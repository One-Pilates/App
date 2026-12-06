jest.mock("@/services/api", () => {
  const api = {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
    defaults: { baseURL: "http://servidor:8080/" },
  };
  return {
    __esModule: true,
    default: api,
    api,
    urlApi: (c: string) => `http://servidor:8080/${c.replace(/^\/+/, "")}`,
  };
});

import api from "@/services/api";
import { alunoApi, fotoAlunoApi, mensagemDeErro, urlFotoAluno } from "@/services/aluno";
import { conflitosApi, dataHoraCurta, mensagemErro } from "@/services/conflitos";
import { creditosApi, textoCreditos } from "@/services/creditos";
import { notificacoesApi } from "@/services/notificacoes";
import { ROTULO_STATUS, solicitacoesApi } from "@/services/solicitacoes";
import { dataCurta, nomeOrigem, nomeRegiao, origensDiagnostico, regioesCorporais, saudeApi } from "@/services/saude";

const m = api as unknown as Record<"get" | "post" | "put" | "patch" | "delete", jest.Mock>;

beforeEach(() => {
  for (const f of Object.values(m)) {
    if (typeof f === "function") f.mockReset().mockResolvedValue({ data: { foto: "f.jpg", naoLidas: 3 } });
  }
});

async function chamarTodos(obj: Record<string, (...a: any[]) => any>, args: any[]) {
  for (const f of Object.values(obj)) {
    await f(...args);
  }
}

describe("wrappers da API", () => {
  it("aluno, foto, conflitos, créditos, notificações, solicitações e saúde chamam a rota", async () => {
    await chamarTodos(alunoApi as any, [1, 2]);
    await chamarTodos(fotoAlunoApi as any, [1, {}]);
    await chamarTodos(conflitosApi as any, [1, 2]);
    await chamarTodos(creditosApi as any, [1, 2, 3]);
    await chamarTodos(notificacoesApi as any, ["tok"]);
    await chamarTodos(solicitacoesApi as any, [1, 2, 3]);
    await chamarTodos(saudeApi as any, [1, 2, 3]);
    expect(m.get).toHaveBeenCalledWith("api/aluno/pacotes");
    expect(m.post).toHaveBeenCalledWith("api/conflitos-ausencia/1/substituir", { professorId: 2 });
    expect(m.put).toHaveBeenCalledWith("api/alunos/1/pacotes/2", { aulas: 3 });
    expect(m.delete).toHaveBeenCalledWith("api/notificacoes/dispositivos", { params: { token: "tok" } });
    expect(saudeApi.caminhoArquivoAnexo(1, 2, 3)).toBe("api/alunos/1/diagnosticos/2/anexos/3/arquivo");
  });

  it("respostas vazias viram lista vazia", async () => {
    m.get.mockResolvedValue({ data: null });
    await expect(creditosApi.meus()).resolves.toEqual([]);
    await expect(creditosApi.doAluno(1)).resolves.toEqual([]);
    await expect(solicitacoesApi.minhas()).resolves.toEqual([]);
    await expect(solicitacoesApi.pendentes()).resolves.toEqual([]);
    await expect(solicitacoesApi.especialidades()).resolves.toEqual([]);
    await expect(solicitacoesApi.horarios(1, "a", "b")).resolves.toEqual([]);
    m.get.mockResolvedValue({ data: {} });
    await expect(notificacoesApi.naoLidas()).resolves.toBe(0);
  });

  it("salvarEvidencia usa o título que existir e nota nula", async () => {
    await saudeApi.salvarEvidencia(1, { tituloEstudo: "E", link: "l" } as any);
    expect(m.post).toHaveBeenCalledWith("api/alunos/1/evidencias", expect.objectContaining({ titulo: "E", nota: null }));
  });
});

describe("funções auxiliares", () => {
  it("mensagens de erro do backend", () => {
    expect(mensagemDeErro({ response: { data: "texto" } })).toBe("texto");
    expect(mensagemDeErro({ response: { data: { erros: ["a", "b"] } } })).toBe("a\nb");
    expect(mensagemDeErro({ response: { data: { erro: "e" } } })).toBe("e");
    expect(mensagemDeErro({}, "padrão")).toBe("padrão");
    expect(mensagemDeErro(null).length).toBeGreaterThan(0);
    expect(mensagemErro({ response: { data: "x" } }, "p")).toBe("x");
    expect(mensagemErro({ response: { data: { mensagem: "m" } } }, "p")).toBe("m");
    expect(mensagemErro(undefined, "p")).toBe("p");
  });
  it("datas, fotos e rótulos", () => {
    expect(dataHoraCurta("2026-12-08T09:00:00")).toContain("09:00");
    expect(dataHoraCurta("2026")).toBe("");
    expect(urlFotoAluno("imagens/abc.jpg")).toBe("http://servidor:8080/api/imagens/abc.jpg");
    expect(urlFotoAluno(null)).toBeNull();
    expect(textoCreditos(1)).not.toBe(textoCreditos(-3));
    expect(textoCreditos(-3)).toMatch(/^3 /);
    expect(regioesCorporais()).toHaveLength(10);
    expect(origensDiagnostico()).toHaveLength(3);
    expect(nomeRegiao("JOELHO").length).toBeGreaterThan(0);
    expect(nomeRegiao("X")).toBe("");
    expect(nomeOrigem("LAUDO_MEDICO").length).toBeGreaterThan(0);
    expect(nomeOrigem(null)).toBe("");
    expect(dataCurta("2026-12-05T10:00")).toBe("05/12/2026");
    expect(dataCurta("2026")).toBe("");
    expect(dataCurta(null)).toBe("");
    expect(Object.values(ROTULO_STATUS).every((r) => r.length > 0)).toBe(true);
  });
});
