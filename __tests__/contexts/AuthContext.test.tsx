jest.mock("@/services/api", () => {
  const api = { post: jest.fn(), delete: jest.fn(() => Promise.resolve()) };
  return { __esModule: true, default: api, api };
});

import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import api from "@/services/api";
import { AuthProvider, STORAGE_KEY_REMEMBER_SESSION, useAuth } from "@/contexts/AuthContext";

const post = (api as any).post as jest.Mock;
const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>;
const usuario = { id: 1, nome: "Ana", role: "SECRETARIA", primeiroAcesso: true };

async function montar() {
  const r = await renderHook(() => useAuth(), { wrapper });
  await waitFor(() => expect(r.result.current.loading).toBe(false));
  return r;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  post.mockReset();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("AuthContext", () => {
  it("restaura a sessão lembrada", async () => {
    await AsyncStorage.multiSet([[STORAGE_KEY_REMEMBER_SESSION, "true"], ["token", "t"], ["user", JSON.stringify(usuario)]]);
    const { result } = await montar();
    expect(result.current.user?.nome).toBe("Ana");
  });

  it("limpa a sessão não lembrada", async () => {
    await AsyncStorage.multiSet([["token", "t"], ["user", "{}"]]);
    const { result } = await montar();
    expect(result.current.user).toBeNull();
    expect(await AsyncStorage.getItem("token")).toBeNull();
  });

  it("registra falha ao ler o armazenamento", async () => {
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("x"));
    await montar();
    expect(console.error).toHaveBeenCalled();
  });

  it("faz login, atualiza e sai", async () => {
    post.mockResolvedValue({ data: { token: "Bearer abc", funcionario: { ...usuario, role: "" }, role: "ADMINISTRADOR" } });
    const { result } = await montar();
    let r: any;
    await act(async () => {
      r = await result.current.login(" ana@x.com ", "s", true);
    });
    expect(r).toEqual({ success: true, primeiroAcesso: true });
    expect(result.current.user?.role).toBe("ADMINISTRADOR");
    expect(await AsyncStorage.getItem("token")).toBe('"abc"');
    await act(() => result.current.updateUser({ ...result.current.user!, nome: "Ana B" }));
    expect(result.current.user?.nome).toBe("Ana B");
    await AsyncStorage.setItem("@onepilates_push_token", "push");
    await act(() => result.current.logout());
    expect(result.current.user).toBeNull();
    expect((api as any).delete).toHaveBeenCalled();
  });

  it("recusa respostas sem token ou sem usuário", async () => {
    const { result } = await montar();
    post.mockResolvedValueOnce({ data: {} }).mockResolvedValueOnce({ data: { jwt: "j" } });
    const a = await result.current.login("a", "b");
    const b = await result.current.login("a", "b");
    expect(a.success || b.success).toBe(false);
    expect(a.message).not.toBe(b.message);
  });

  it("traduz os erros do login", async () => {
    const { result } = await montar();
    const casos = [
      {},
      { response: { data: { codigoErro: "CREDENCIAIS_INVALIDAS" } } },
      { response: { data: { codigoErro: "ENTIDADE_NAO_ENCONTRADA" } } },
      { response: { data: { codigoErro: "PERFIL_INATIVO", erro: "inativo" } } },
      { response: { data: { codigoErro: "PERFIL_INATIVO" } } },
      { response: { data: "texto do servidor" } },
      { response: { data: null } },
    ];
    const msgs: string[] = [];
    for (const c of casos) {
      post.mockRejectedValueOnce(c);
      msgs.push((await result.current.login("a", "b")).message!);
    }
    expect(msgs[3]).toBe("inativo");
    expect(msgs[5]).toBe("texto do servidor");
    expect(msgs[1]).toBe(msgs[6]);
    expect(new Set(msgs).size).toBe(6);
  });

  it("logout registra erro sem quebrar", async () => {
    const { result } = await montar();
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("x"));
    await act(() => result.current.logout());
    expect(console.error).toHaveBeenCalled();
  });
});
