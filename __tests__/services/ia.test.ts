jest.mock("@/services/api", () => {
  const api = { get: jest.fn(), post: jest.fn(), delete: jest.fn() };
  return { __esModule: true, default: api, api };
});

import { Platform } from "react-native";
import api from "@/services/api";
import * as ia from "@/services/ia";

const m = api as unknown as Record<"get" | "post" | "delete", jest.Mock>;

beforeEach(() => {
  m.get.mockReset();
  m.post.mockReset();
  m.delete.mockReset();
  jest.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void) => {
    fn();
    return 0;
  }) as any);
});
afterEach(() => jest.restoreAllMocks());

describe("extrairPassosIA", () => {
  it("monta os passos conforme o status", () => {
    expect(ia.extrairPassosIA(null)).toEqual([]);
    expect(ia.extrairPassosIA({ status: "PENDENTE" } as any)).toHaveLength(1);
    expect(ia.extrairPassosIA({ status: "PROCESSANDO" } as any)[0].status).toBe("EM_ANDAMENTO");
    const comAcao = ia.extrairPassosIA({
      status: "PROCESSANDO",
      acoes: [{ descricao: " buscou " }, { descricao: "" }],
    } as any);
    expect(comAcao.map((p) => p.texto)[0]).toBe("buscou");
    expect(comAcao).toHaveLength(2);
    const ativo = ia.extrairPassosIA({ status: "PROCESSANDO", acoes: [{ descricao: "a", status: "EM_ANDAMENTO" }] } as any);
    expect(ativo).toHaveLength(1);
  });
});

describe("conversarComAgenteTexto", () => {
  it("acompanha até concluir, avisando o progresso", async () => {
    m.post.mockResolvedValue({ data: { realizacaoId: 9, conversaId: 4 } });
    m.get
      .mockRejectedValueOnce(new Error("rede"))
      .mockResolvedValueOnce({ data: { status: "PROCESSANDO" } })
      .mockResolvedValueOnce({ data: { status: "PROCESSANDO" } })
      .mockResolvedValueOnce({ data: { status: "CONCLUIDO", resposta: "ok", acoes: [{ descricao: "x" }] } });
    const onProgresso = jest.fn();
    const r = await ia.conversarComAgenteTexto({ usuarioId: 1, mensagem: "oi", conversaId: 4, onProgresso });
    expect(r).toEqual({ resposta: "ok", passos: [{ texto: "x", status: "CONCLUIDA" }], conversaId: 4 });
    expect(onProgresso).toHaveBeenCalledTimes(2);
    expect(m.post.mock.calls[0][1]).toMatchObject({ conversaId: 4, novaConversa: false });
  });

  it("traduz os erros de envio", async () => {
    const casos = [
      { response: { status: 401, data: "" } },
      { response: { status: 400, data: { erro: "inválido" } } },
      { response: { status: 500, data: null } },
      { message: "sem rede" },
      {},
    ];
    const msgs: string[] = [];
    for (const c of casos) {
      m.post.mockRejectedValueOnce(c);
      await ia.conversarComAgenteTexto({ usuarioId: 1, mensagem: "x" }).catch((e) => msgs.push(e.message));
    }
    expect(msgs[1]).toBe("inválido");
    expect(msgs[3]).toBe("sem rede");
    expect(new Set(msgs).size).toBe(5);
  });

  it("falha sem identificador, com erro do agente ou por excesso de falhas", async () => {
    m.post.mockResolvedValue({ data: {} });
    await expect(ia.conversarComAgenteTexto({ usuarioId: 1, mensagem: "x" })).rejects.toThrow();
    m.post.mockResolvedValue({ data: { realizacaoId: 1 } });
    m.get.mockResolvedValueOnce({ data: { status: "ERRO", erro: "deu ruim" } });
    await expect(ia.conversarComAgenteTexto({ usuarioId: 1, mensagem: "x" })).rejects.toThrow("deu ruim");
    m.get.mockRejectedValue(new Error("rede"));
    await expect(ia.conversarComAgenteTexto({ usuarioId: 1, mensagem: "x" })).rejects.toThrow("rede");
  });

  it("desiste depois do tempo limite", async () => {
    m.post.mockResolvedValue({ data: { realizacaoId: 1 } });
    let agora = 0;
    jest.spyOn(Date, "now").mockImplementation(() => (agora += 100000));
    m.get.mockResolvedValue({ data: { status: "PROCESSANDO" } });
    await expect(ia.conversarComAgenteTexto({ usuarioId: 1, mensagem: "x" })).rejects.toThrow();
  });
});

describe("conversarComAgenteAudio", () => {
  const os = Platform.OS;
  afterEach(() => {
    Platform.OS = os;
  });
  it("envia o áudio no celular e na web", async () => {
    m.post.mockResolvedValue({ data: { realizacaoId: 2, textoTranscrito: " olá ", conversaId: 7 } });
    m.get.mockResolvedValue({ data: { status: "CONCLUIDO" } });
    const onTranscrito = jest.fn();
    Platform.OS = "android";
    const r = await ia.conversarComAgenteAudio({ usuarioId: 1, audio: { uri: "file://a" } as any, conversaId: 7, onTranscrito });
    expect(r.textoTranscrito).toBe("olá");
    expect(onTranscrito).toHaveBeenCalledWith("olá");
    Platform.OS = "web";
    await ia.conversarComAgenteAudio({ usuarioId: 1, audio: { uri: "blob:a", file: new Blob(["x"]) } as any });
    globalThis.fetch = jest.fn().mockResolvedValue({ blob: () => Promise.resolve(new Blob(["y"])) }) as any;
    m.post.mockResolvedValue({ data: { realizacaoId: 2 } });
    const sem = await ia.conversarComAgenteAudio({ usuarioId: 1, audio: { uri: "blob:a", name: "g.webm" } as any });
    expect(sem.textoTranscrito.length).toBeGreaterThan(0);
  });
  it("trata erro de envio e falta de identificador", async () => {
    m.post.mockRejectedValueOnce({ response: { status: 403, data: "proibido" } });
    await expect(ia.conversarComAgenteAudio({ usuarioId: 1, audio: { uri: "a" } as any })).rejects.toThrow("proibido");
    m.post.mockResolvedValueOnce({ data: null });
    await expect(ia.conversarComAgenteAudio({ usuarioId: 1, audio: { uri: "a" } as any })).rejects.toThrow();
  });
});

describe("histórico", () => {
  it("lista, abre e exclui conversas", async () => {
    m.get.mockResolvedValueOnce({ data: [{ id: 1 }] }).mockResolvedValueOnce({ data: "x" }).mockResolvedValueOnce({ data: { id: 2 } });
    await expect(ia.listarConversasIA()).resolves.toEqual([{ id: 1 }]);
    await expect(ia.listarConversasIA()).resolves.toEqual([]);
    await expect(ia.obterConversaIA(2)).resolves.toEqual({ id: 2 });
    await ia.excluirConversaIA(2);
    expect(m.delete.mock.calls[0][0]).toBe("api/ia/conversas/2");
  });
});
