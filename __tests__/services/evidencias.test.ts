import { AxiosError, AxiosHeaders } from "axios";
import { linkPermitido, pesquisarEvidencias, tituloDoEstudo, tomDoStatus } from "@/services/evidencias";

function cliente(resultado: () => Promise<unknown>) {
  return { post: jest.fn(resultado) } as any;
}
function erro(status?: number, data?: unknown) {
  const e = new AxiosError("x");
  if (status) e.response = { status, data, statusText: "", headers: {}, config: { headers: new AxiosHeaders() } };
  return e;
}

describe("evidências", () => {
  it("devolve os dados da pesquisa", async () => {
    const c = cliente(() => Promise.resolve({ data: { status: "OK" } }));
    await expect(pesquisarEvidencias({ termo: "lombar" } as any, c)).resolves.toEqual({ status: "OK" });
  });
  it("traduz erros", async () => {
    const msgs: string[] = [];
    for (const e of [erro(403), erro(500, " falhou "), erro(500, { erro: "e" }), erro(500, {}), erro(500), erro(), new Error("x")]) {
      await pesquisarEvidencias({} as any, cliente(() => Promise.reject(e))).catch((x) => msgs.push(x.message));
    }
    expect(msgs[1]).toBe("falhou");
    expect(msgs[2]).toBe("e");
    expect(msgs[3]).toBe(msgs[4]);
    expect(msgs[5]).toBe(msgs[6]);
    expect(msgs[0]).not.toBe(msgs[3]);
  });
  it("tom, título e links", () => {
    expect(tomDoStatus("URGENCIA")).toBe("alerta");
    expect(tomDoStatus("SEM_RESULTADOS")).toBe("info");
    expect(tomDoStatus(undefined)).toBe("ok");
    expect(tituloDoEstudo({ tituloArtigo: "A" } as any)).toBe("A");
    expect(tituloDoEstudo({ tituloEstudo: "B" } as any)).toBe("B");
    expect(tituloDoEstudo({} as any).length).toBeGreaterThan(0);
    expect(linkPermitido("https://pubmed.ncbi.nlm.nih.gov/1/")).toBe(true);
    expect(linkPermitido("https://evil.com/pubmed.ncbi.nlm.nih.gov/")).toBe(false);
    expect(linkPermitido(null)).toBe(false);
  });
});
