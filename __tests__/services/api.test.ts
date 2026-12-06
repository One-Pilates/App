import AsyncStorage from "@react-native-async-storage/async-storage";
import api, { normalizeToken, urlApi } from "@/services/api";

const handlersReq = (api.interceptors.request as any).handlers;
const handlersResp = (api.interceptors.response as any).handlers;
const aoPedir = handlersReq[0].fulfilled;
const aoFalhar = handlersResp[0].rejected;
const aoResponder = handlersResp[0].fulfilled;

describe("api", () => {
  beforeEach(() => AsyncStorage.clear());

  it("normaliza o token", () => {
    expect(normalizeToken(null)).toBe("");
    expect(normalizeToken(' "" ')).toBe("");
    expect(normalizeToken('"Bearer abc"')).toBe("abc");
    expect(normalizeToken("xyz")).toBe("xyz");
  });

  it("monta a URL sem barra dupla", () => {
    api.defaults.baseURL = "http://s:8080//";
    expect(urlApi("/api/x")).toBe("http://s:8080/api/x");
    api.defaults.baseURL = undefined;
    expect(urlApi("api/x")).toBe("/api/x");
  });

  it("põe o token no cabeçalho quando existe", async () => {
    const semToken = await aoPedir({ headers: {} });
    expect(semToken.headers.Authorization).toBeUndefined();
    await AsyncStorage.setItem("token", "Bearer t1");
    const comToken = await aoPedir({ headers: {} });
    expect(comToken.headers.Authorization).toBe("Bearer t1");
    expect(aoResponder("r")).toBe("r");
  });

  it("retenta GET em queda de rede", async () => {
    jest.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void) => {
      fn();
      return 0;
    }) as any);
    const request = jest.spyOn(api, "request").mockResolvedValue({ data: 1 } as any);
    const config: any = { method: "get" };
    await expect(aoFalhar({ config, code: "ERR_NETWORK" })).resolves.toEqual({ data: 1 });
    expect(config._retryCount).toBe(1);
    config._retryCount = 2;
    await expect(aoFalhar({ config, message: "Network Error" })).rejects.toBeTruthy();
    request.mockRestore();
    jest.restoreAllMocks();
  });

  it("limpa a sessão quando a autenticação falha", async () => {
    const casos = [
      { response: { status: 401 } },
      { response: { status: 400, data: "Unauthorized" } },
      { response: { status: 400, data: { message: "token inválido" } } },
    ];
    for (const c of casos) {
      await AsyncStorage.setItem("token", "t");
      await aoFalhar({ ...c, config: { method: "post" } }).catch(() => {});
      expect(await AsyncStorage.getItem("token")).toBeNull();
    }
    await AsyncStorage.setItem("token", "t");
    await aoFalhar({ response: { status: 401 }, config: { skipAuthRedirect: true } }).catch(() => {});
    await aoFalhar({ response: { status: 400, data: { erro: "outro" } } }).catch(() => {});
    await aoFalhar({ response: { status: 500 } }).catch(() => {});
    expect(await AsyncStorage.getItem("token")).toBe("t");
  });

  it("segue mesmo se o armazenamento falhar", async () => {
    const aviso = jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.spyOn(AsyncStorage, "removeItem").mockRejectedValueOnce(new Error("x"));
    await aoFalhar({ response: { status: 401 } }).catch(() => {});
    expect(aviso).toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
