import { digitar, logarComo, microfone, renderizar, screen, tocar } from "../apoio/ambiente";
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { tr } from "@/i18n";
import AssistenteIASheet from "@/components/agenda/AssistenteIASheet";
import * as ia from "@/services/ia";

jest.mock("@/services/ia", () => ({
  conversarComAgenteTexto: jest.fn(),
  conversarComAgenteAudio: jest.fn(),
  listarConversasIA: jest.fn(),
  obterConversaIA: jest.fn(),
  excluirConversaIA: jest.fn(),
}));

const servico = ia as unknown as Record<string, jest.Mock>;

/** Resposta em Markdown com título, lista, rótulos e tabela: passa por toda a formatação da OneIA. */
const RESPOSTA_RICA = [
  "### Aulas de hoje",
  "Resumo do **estúdio** com &amp; entidades.",
  "- Pilates às 08:00",
  "- Fisioterapia às 10:00",
  "1. Confirmar presença",
  "2) Avisar professor",
  "<strong>Sala:</strong> Sala 1",
  "<strong>Professor:</strong> Bia",
  "| Aluno | Horário | Status |",
  "| --- | :---: | --- |",
  "| Carlos | 08:00 | CONFIRMADA |",
  "| Duda | 10:00 | PENDENTE |",
  "***Observação final***",
  "TEXTO EM CAIXA ALTA PARA SUAVIZAR",
].join("\n");

const passos = [
  { texto: "Consultou a agenda", status: "CONCLUIDA" },
  { texto: "Verificou conflitos", status: "ERRO" },
];

beforeEach(async () => {
  await AsyncStorage.clear();
  Object.values(servico).forEach((f) => (f as any)?.mockReset?.());
  servico.listarConversasIA.mockResolvedValue([
    { conversaId: 77, titulo: "Conversa antiga", criadaEm: "2026-01-02T10:00:00Z", ultimoUso: "2026-01-03T10:00:00Z" },
  ]);
  servico.obterConversaIA.mockResolvedValue({
    mensagens: [
      { realizacaoId: 1, mensagemOriginal: "Quem dá aula amanhã?", resposta: "A Bia.", status: "CONCLUIDA", acoes: [{ descricao: "Leu a agenda", status: "CONCLUIDA" }], criadoEm: "2026-01-03T10:00:00Z" },
      { realizacaoId: 2, mensagemOriginal: "E depois?", erro: "Falhou", status: "ERRO", acoes: [] },
    ],
  });
  servico.excluirConversaIA.mockResolvedValue(undefined);
  servico.conversarComAgenteTexto.mockImplementation(async ({ onProgresso }) => {
    onProgresso?.([{ texto: "Pensando", status: "EM_ANDAMENTO" }]);
    return { resposta: RESPOSTA_RICA, passos, conversaId: 99 };
  });
  servico.conversarComAgenteAudio.mockImplementation(async ({ onTranscrito, onProgresso }) => {
    onTranscrito?.("Quais aulas temos hoje?");
    onProgresso?.([{ texto: "Consultando", status: "EM_ANDAMENTO" }]);
    return { resposta: "Hoje há 2 aulas.", textoTranscrito: "Quais aulas temos hoje?", passos: [], conversaId: 99 };
  });
});

async function abrir(role = "SECRETARIA") {
  logarComo(role, { nome: "Ana Souza" });
  const onFechar = jest.fn();
  const onAlterado = jest.fn();
  await renderizar(<AssistenteIASheet visible onFechar={onFechar} onAlterado={onAlterado} />);
  return { onFechar, onAlterado };
}

describe("AssistenteIASheet", () => {
  it("envia uma sugestão, mostra a resposta formatada e as etapas, e salva no histórico", async () => {
    const { onAlterado, onFechar } = await abrir();
    expect(screen.getByText(new RegExp(tr("x.por_onde_comecamos")))).toBeTruthy();

    await tocar(screen.getByText(tr("x.tarefas")));
    await tocar(screen.getByText(tr("x.quais_aulas_temos_hoje")));

    expect(servico.conversarComAgenteTexto).toHaveBeenCalledWith(
      expect.objectContaining({ mensagem: tr("x.quais_aulas_temos_hoje"), novaConversa: true }),
    );
    expect(screen.getByText("Aulas de hoje")).toBeTruthy();
    expect(screen.getAllByText(/Carlos/).length).toBeGreaterThan(0);
    expect(onAlterado).toHaveBeenCalled();

    await tocar(screen.getByText(new RegExp(tr("x.etapas_executadas"))));
    expect(screen.getByText("Consultou a agenda")).toBeTruthy();

    const [chave] = (await AsyncStorage.getAllKeys()).filter((k) => k.includes("oneia_historico"));
    const salvo = JSON.parse((await AsyncStorage.getItem(chave)) || "[]");
    expect(salvo.some((c: any) => c.backendConversaId === 99)).toBe(true);

    await tocar(screen.getByLabelText(tr("x.voltar_para_o_aplicativo")));
    expect(onFechar).toHaveBeenCalled();
  });

  it("digita uma pergunta, continua a conversa e trata erro da IA", async () => {
    await abrir("PROFESSOR");
    await digitar(screen.getByPlaceholderText(tr("x.peca_para_a_oneia")), "Minhas aulas?");
    await tocar(screen.getByLabelText(tr("x.enviar_mensagem")));
    expect(screen.getByText("Minhas aulas?")).toBeTruthy();

    servico.conversarComAgenteTexto.mockRejectedValueOnce(new Error("IA indisponível"));
    await digitar(screen.getByPlaceholderText(tr("x.peca_para_a_oneia")), "E amanhã?");
    await tocar(screen.getByLabelText(tr("x.enviar_mensagem")));
    expect(servico.conversarComAgenteTexto).toHaveBeenLastCalledWith(
      expect.objectContaining({ novaConversa: false, conversaId: 99 }),
    );
    expect(screen.getAllByText("IA indisponível").length).toBeGreaterThan(0);

    // o botão de ações rápidas com conversa aberta começa uma nova
    await tocar(screen.getByLabelText(tr("x.acoes_rapidas")));
    expect(screen.queryByText("Minhas aulas?")).toBeNull();
  });

  it("abre o histórico, recarrega uma conversa do servidor e a exclui", async () => {
    await abrir();
    await tocar(screen.getByLabelText(tr("x.abrir_historico_de_conversas")));
    expect(screen.getByText("Conversa antiga")).toBeTruthy();

    await tocar(screen.getByText("Conversa antiga"));
    expect(servico.obterConversaIA).toHaveBeenCalledWith(77);
    expect(screen.getByText("Quem dá aula amanhã?")).toBeTruthy();
    expect(screen.getByText("Falhou")).toBeTruthy();

    await tocar(screen.getByLabelText(tr("x.abrir_historico_de_conversas")));
    await tocar(screen.getAllByLabelText(tr("x.excluir_conversa"))[0]);
    expect(servico.excluirConversaIA).toHaveBeenCalledWith(77);
    expect(screen.queryByText("Quem dá aula amanhã?")).toBeNull();

    await tocar(screen.getByLabelText(tr("x.abrir_historico_de_conversas")));
    await tocar(screen.getByText(tr("x.nova_conversa")));
  });

  it("mostra o histórico vazio quando o servidor falha", async () => {
    servico.listarConversasIA.mockRejectedValue(new Error("offline"));
    await abrir();
    await tocar(screen.getByLabelText(tr("x.abrir_historico_de_conversas")));
    expect(screen.getByText(tr("x.nenhuma_conversa_salva"))).toBeTruthy();
  });

  it("grava um áudio, transcreve e mostra a resposta", async () => {
    microfone.permitido = true;
    microfone.uri = "file://gravacao.m4a";
    await abrir();
    await tocar(screen.getByLabelText(tr("x.gravar_audio")));
    expect(screen.getByText(new RegExp(tr("x.ouvindo")))).toBeTruthy();

    await tocar(screen.getByText(tr("x.enviar")));
    expect(servico.conversarComAgenteAudio).toHaveBeenCalledWith(
      expect.objectContaining({ audio: expect.objectContaining({ uri: "file://gravacao.m4a" }) }),
    );
    expect(screen.getByText("Quais aulas temos hoje?")).toBeTruthy();
    expect(screen.getByText("Hoje há 2 aulas.")).toBeTruthy();
  });

  it("cancela a gravação, recusa sem permissão e trata falha na transcrição", async () => {
    await abrir();
    await tocar(screen.getByLabelText(tr("x.gravar_audio")));
    expect(screen.queryByText(new RegExp(tr("x.ouvindo")))).toBeNull();

    microfone.permitido = true;
    await tocar(screen.getByLabelText(tr("x.gravar_audio")));
    await tocar(screen.getByLabelText(tr("x.cancelar_gravacao")));
    expect(servico.conversarComAgenteAudio).not.toHaveBeenCalled();

    // sem arquivo gravado não envia nada
    await tocar(screen.getByLabelText(tr("x.gravar_audio")));
    await tocar(screen.getByText(tr("x.enviar")));
    expect(servico.conversarComAgenteAudio).not.toHaveBeenCalled();

    microfone.uri = "file://gravacao.m4a";
    servico.conversarComAgenteAudio.mockRejectedValueOnce(new Error("Áudio ilegível"));
    await tocar(screen.getByLabelText(tr("x.gravar_audio")));
    await tocar(screen.getByText(tr("x.enviar")));
    expect(screen.getAllByText("Áudio ilegível").length).toBeGreaterThan(0);
  });
});
