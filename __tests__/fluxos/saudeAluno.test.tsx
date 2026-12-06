import { alertas, digitar, falhar, galeria, logarComo, parametros, renderizar, responder, screen, tocar, tocarSeHouver } from "../apoio/ambiente";
import { mockDados as dados } from "../apoio/dados";
import React from "react";
import { Platform } from "react-native";
import { tr } from "@/i18n";
import i18n from "@/i18n";
import api from "@/services/api";
import AnexosDiagnostico from "@/components/saude/AnexosDiagnostico";
import DiagnosticoFormSheet from "@/components/saude/DiagnosticoFormSheet";
import EvidenciasSheet from "@/components/evidencias/EvidenciasSheet";
import SolicitarAulaScreen from "@/components/aluno/SolicitarAulaScreen";
import LessonDetailsScreen from "@/components/aluno/LessonDetailsScreen";
import { escolherImagem, perguntarFonteImagem } from "@/utils/imagens";

const m = api as unknown as Record<string, jest.Mock>;
const t = (k: string, v: Record<string, unknown> = {}) => String(i18n.t(k, v));

describe("AnexosDiagnostico", () => {
  it("lista, envia por câmera, galeria e PDF, abre e remove", async () => {
    await renderizar(<AnexosDiagnostico alunoId={3} diagnosticoId={1} />);
    expect(screen.getByText("laudo.pdf")).toBeTruthy();
    await tocar(screen.getByText(tr("x.camera")));
    await tocar(screen.getByText(tr("x.galeria")));
    await tocar(screen.getByText("PDF"));
    expect(m.post.mock.calls.filter(([u]) => /anexos$/.test(u)).length).toBe(3);
    await tocar(screen.getByLabelText("Abrir laudo.pdf"));
    await tocar(screen.getByLabelText("Abrir raio-x.jpg"));
    await tocarSeHouver(/fechar/i);
    await tocar(screen.getByLabelText("Remover laudo.pdf"));
    expect(m.delete.mock.calls.some(([u]) => /anexos\/50/.test(u))).toBe(true);
  });

  it("arquivo grande, permissão negada e erros", async () => {
    galeria.resultado = { canceled: false, assets: [{ uri: "file://g.jpg", fileSize: 50 * 1024 * 1024 }] };
    falhar("delete", /anexos/, 500);
    await renderizar(<AnexosDiagnostico alunoId={3} diagnosticoId={1} />);
    await tocar(screen.getByText(tr("x.galeria")));
    galeria.permitido = false;
    await tocar(screen.getByText(tr("x.camera")));
    await tocar(screen.getByLabelText("Remover laudo.pdf"));
    galeria.resultado = { canceled: false, assets: [{ uri: "file://foto.jpg", fileSize: 2000, mimeType: "image/jpeg", fileName: "foto.jpg" }] };
    await screen.unmount();
    falhar("get", /anexos/, 500);
    await renderizar(<AnexosDiagnostico alunoId={3} diagnosticoId={1} />);
    expect(screen.getByText(tr("x.nenhum_exame_anexado"))).toBeTruthy();
  });

  it("utilitário de imagens: cancelar e perguntar a fonte", async () => {
    galeria.resultado = { canceled: true, assets: [] };
    await expect(escolherImagem("galeria", { motivo: "x", quadrada: true })).resolves.toBeNull();
    galeria.resultado = { canceled: false, assets: [{ uri: "file://foto.jpg" }] };
    await expect(perguntarFonteImagem("Foto")).resolves.toBe("galeria");
    const os = Platform.OS;
    Platform.OS = "web";
    await expect(perguntarFonteImagem("Foto")).resolves.toBe("galeria");
    Platform.OS = os;
  });
});

describe("DiagnosticoFormSheet", () => {
  it("cria e edita diagnóstico", async () => {
    const onSalvo = jest.fn();
    await renderizar(<DiagnosticoFormSheet visible alunoId={3} onFechar={jest.fn()} onSalvo={onSalvo} />);
    await tocar(screen.getByText(tr("x.salvar")));
    await digitar(screen.getByPlaceholderText(tr("x.ex_lombalgia_cronica")), "Lombalgia");
    await tocarSeHouver(tr("x.selecione"));
    for (const rot of [tr("x.regiao_do_corpo"), tr("x.origem")]) {
      const campos = screen.getAllByText(rot);
      await tocar(campos[0]);
    }
    await tocarSeHouver(t("regiao.COLUNA_LOMBAR"));
    await digitar(screen.getByPlaceholderText(tr("x.detalhes_clinicos_relevantes_para_a_aula")), "Piora sentado");
    await tocar(screen.getByText(tr("x.salvar")));
    expect(m.post.mock.calls.some(([u]) => /diagnosticos$/.test(u))).toBe(true);
    await screen.unmount();
    falhar("patch", /diagnosticos/, 400, { erro: "Inválido" });
    await renderizar(<DiagnosticoFormSheet visible alunoId={3} editando={dados.diagnosticos[0] as any} onFechar={jest.fn()} onSalvo={onSalvo} />);
    await tocar(screen.getByText(tr("x.salvar")));
    expect(m.patch).toHaveBeenCalled();
  });
});

describe("EvidenciasSheet", () => {
  it("pesquisa, refina, salva e abre estudos", async () => {
    await renderizar(<EvidenciasSheet visible alunoId={3} nomeAluno="Carlos" observacao="dor lombar" especialidadeId={1} onFechar={jest.fn()} />);
    expect(screen.getAllByText(/Pilates e dor lombar/).length).toBeGreaterThan(0);
    await digitar(screen.getByPlaceholderText(tr("x.refine_a_pesquisa_ex_foco_em")), "idosos");
    await tocar(screen.getByLabelText(tr("x.pesquisar_de_novo")));
    await tocar(screen.getByLabelText("Abrir o estudo Pilates e dor lombar"));
    const salvar = screen.queryAllByText(/salvar/i);
    if (salvar.length) await tocar(salvar[0]);
    await tocar(screen.getByLabelText(tr("x.fechar_pesquisa_de_evidencias")));
  });

  it("urgência, erro e tentar de novo", async () => {
    responder("post", /ia\/evidencias/, { status: "URGENCIA", mensagem: "Procure atendimento", estudos: [], sugestoes: [] });
    await renderizar(<EvidenciasSheet visible alunoId={null} nomeAluno="Carlos" onFechar={jest.fn()} />);
    expect(screen.getByText("Procure atendimento")).toBeTruthy();
    await screen.unmount();
    falhar("post", /ia\/evidencias/, 500, { erro: "Base fora do ar" });
    await renderizar(<EvidenciasSheet visible alunoId={3} nomeAluno="Carlos" onFechar={jest.fn()} />);
    expect(screen.getByText(tr("x.nao_foi_possivel_falar_com_o"))).toBeTruthy();
    const antes = m.post.mock.calls.filter(([u]) => /ia\/evidencias/.test(u)).length;
    await tocar(screen.getByText(tr("x.tentar_de_novo")));
    expect(m.post.mock.calls.filter(([u]) => /ia\/evidencias/.test(u)).length).toBe(antes + 1);
  });
});

describe("SolicitarAulaScreen", () => {
  it("entra numa turma e solicita um horário", async () => {
    logarComo("ALUNO", { id: 3 });
    responder("post", /aluno\/solicitacoes$/, { tipo: "AGENDADA", mensagem: "Agendada", agendamentoId: 10, solicitacao: null });
    await renderizar(<SolicitarAulaScreen />);
    await tocarSeHouver("RPG");
    await tocarSeHouver("Pilates");
    await tocarSeHouver("Bia Costa");
    const botoes = screen.queryAllByText(t("solicitar.agendar"));
    if (botoes.length) {
      await tocar(botoes[0]);
      await tocar(screen.getByText(t("solicitar.confirmarAgendamento")));
      await tocarSeHouver(t("solicitar.verAgenda"));
    }
    const solicitar = screen.queryAllByText(t("solicitar.solicitarBotao"));
    if (solicitar.length) {
      await tocar(solicitar[0]);
      await digitar(screen.getByPlaceholderText(t("solicitar.observacaoEx")), "Prefiro a Bia");
      await tocar(screen.getByText(t("solicitar.enviarPedido")));
    }
    expect(m.get.mock.calls.some(([u]) => /horarios/.test(u))).toBe(true);
  });

  it("sem créditos e erro ao pedir", async () => {
    logarComo("ALUNO", { id: 3 });
    falhar("post", /aluno\/solicitacoes$/, 400, { erro: "Sem créditos" });
    responder("get", /solicitacoes\/horarios/, []);
    await renderizar(<SolicitarAulaScreen />);
    await tocarSeHouver("RPG");
    await screen.unmount();
    responder("get", /solicitacoes\/especialidades/, []);
    await renderizar(<SolicitarAulaScreen />);
    expect(screen.getByText(t("solicitar.semCreditosTitulo"))).toBeTruthy();
  });
});

describe("LessonDetailsScreen", () => {
  it("confirma presença e cancela a aula", async () => {
    logarComo("ALUNO", { id: 3 });
    parametros.id = "10";
    await renderizar(<LessonDetailsScreen />);
    await tocar(screen.getByText(t("aula.confirmarPresenca")));
    expect(m.patch.mock.calls.some(([u]) => /presenca/.test(u))).toBe(true);
    await tocar(screen.getByText(t("aula.cancelarAula")));
    expect(m.delete.mock.calls.some(([u]) => /aluno\/aulas\/10/.test(u))).toBe(true);
  });

  it("aula confirmada, erro e não encontrada", async () => {
    logarComo("ALUNO", { id: 3 });
    parametros.id = "11";
    falhar("delete", /aluno\/aulas/, 400, { erro: "Fora do prazo" });
    await renderizar(<LessonDetailsScreen />);
    expect(screen.getByText(t("aula.presencaConfirmada"))).toBeTruthy();
    await tocarSeHouver(t("aula.cancelarAula"));
    await screen.unmount();
    parametros.id = "99";
    falhar("get", /aluno\/aulas\/99/, 404, { erro: "Não encontrada" });
    await renderizar(<LessonDetailsScreen />);
    alertas.confirmar = false;
    await tocarSeHouver(/tentar/i);
  });
});
