import { alertas, digitar, falhar, icone, icones, logarComo, renderizar, responder, screen, seletorData, tocar, tocarSeHouver } from "../apoio/ambiente";
import { mockDados as dados } from "../apoio/dados";
import React from "react";
import { tr } from "@/i18n";
import api from "@/services/api";
import DefinirAusenciaSheet from "@/components/agenda/DefinirAusenciaSheet";
import AulaSheet from "@/components/agenda/AulaSheet";
import AulaEditSheet from "@/components/agenda/AulaEditSheet";
import SolicitacoesSheet from "@/components/agenda/SolicitacoesSheet";
import AlertaAusencia from "@/components/agenda/AlertaAusencia";

const m = api as unknown as Record<string, jest.Mock>;

describe("DefinirAusenciaSheet", () => {
  const posts = () => m.post.mock.calls.filter(([u]) => /^api\/ausencias$/.test(u));

  /** Preenche data de início (e o fim igual), as horas e o motivo. */
  async function preencher(horaInicio: string, horaFim: string, motivo = "Consulta médica") {
    await digitar(screen.getByPlaceholderText(tr("x.descreva_o_motivo_da_ausencia")), motivo);
    await tocar(screen.getAllByText(tr("x.formato_data"))[0]);
    await tocar(screen.getByTestId("seletor-data"));
    await tocar(screen.getAllByText("--:--")[0]);
    await tocar(screen.getAllByText(`${horaInicio}h`).at(-1));
    await tocar(screen.getAllByText("--:--").at(-1));
    await tocar(screen.getAllByText(`${horaFim}h`).at(-1));
  }

  beforeEach(() => {
    Object.values(m).forEach((f) => (f as any)?.mockClear?.());
  });

  it("a secretaria escolhe o professor, valida os campos e cria a ausência", async () => {
    const onCriada = jest.fn();
    const onFechar = jest.fn();
    responder("get", /api\/ausencias\/professor\/2/, []);
    await renderizar(<DefinirAusenciaSheet visible professores={dados.professores} onFechar={onFechar} onCriada={onCriada} />);

    await tocar(screen.getAllByText(tr("x.definir_ausencia")).at(-1)); // sem professor
    await tocar(screen.getByText(tr("x.selecione_um_professor")));
    await tocar(screen.getAllByText("Bia Costa").at(-1));
    await tocar(screen.getAllByText(tr("x.definir_ausencia")).at(-1)); // sem motivo
    await digitar(screen.getByPlaceholderText(tr("x.descreva_o_motivo_da_ausencia")), "Consulta");
    await tocar(screen.getAllByText(tr("x.definir_ausencia")).at(-1)); // sem datas
    expect(posts()).toHaveLength(0);

    await preencher("12:00", "08:00");
    await tocar(screen.getAllByText(tr("x.definir_ausencia")).at(-1)); // fim antes do início
    expect(posts()).toHaveLength(0);

    await tocar(screen.getByText("12:00"));
    await tocar(screen.getAllByText("10:00h").at(-1));
    await tocar(screen.getByText("08:00"));
    await tocar(screen.getAllByText("12:00h").at(-1));
    await tocar(screen.getAllByText(tr("x.definir_ausencia")).at(-1));
    expect(posts()).toHaveLength(1);
    expect(posts()[0][1]).toEqual(
      expect.objectContaining({ professorId: 2, motivo: "Consulta médica", dataInicio: expect.stringMatching(/T10:00:00$/), dataFim: expect.stringMatching(/T12:00:00$/) }),
    );
    expect(onCriada).toHaveBeenCalledWith("2");
    expect(onFechar).toHaveBeenCalled();
  });

  it("não cria se já existe ausência no mesmo período e mostra o erro do servidor", async () => {
    logarComo("PROFESSOR", { id: 2 });
    seletorData.data = new Date(2030, 0, 7);
    responder("get", /api\/ausencias\/professor\/2/, [{ id: 1, dataInicio: "2030-01-07T09:00:00", dataFim: "2030-01-07T11:00:00" }]);
    await renderizar(<DefinirAusenciaSheet visible professores={dados.professores} professorFixo={2} onFechar={jest.fn()} onCriada={jest.fn()} />);
    await preencher("10:00", "12:00", "Viagem");
    await tocar(screen.getAllByText(tr("x.definir_ausencia")).at(-1));
    expect(posts()).toHaveLength(0);

    responder("get", /api\/ausencias\/professor\/2/, []);
    falhar("post", /^api\/ausencias$/, 409, { erro: "Já existe ausência" });
    await tocar(screen.getAllByText(tr("x.definir_ausencia")).at(-1));
    expect(posts()).toHaveLength(1);

    alertas.escolher = tr("x.cancelar");
    await tocar(screen.getAllByText(tr("x.definir_ausencia")).at(-1));
    expect(posts()).toHaveLength(1);
    await tocar(icone("x"));
  });
});

describe("AulaSheet", () => {
  it("mostra a aula, abre o aluno, salva observação e exclui", async () => {
    const onAlterado = jest.fn();
    const onEditar = jest.fn();
    await renderizar(<AulaSheet visible agendamento={dados.agendamentos[0] as any} podeEditar onFechar={jest.fn()} onEditar={onEditar} onAlterado={onAlterado} />);
    await tocar(screen.getByText(tr("x.editar_aula")));
    expect(onEditar).toHaveBeenCalled();
    await tocar(screen.getAllByText(/^Alunos/).at(-1));
    await tocar(screen.getByLabelText(tr("x.ver_informacoes_de", { v0: "Carlos Lima" })));
    expect(screen.getAllByText(/Hérnia de disco/).length).toBeGreaterThan(0);
    await tocar(icone("edit-2"));
    await digitar(screen.getByPlaceholderText(tr("x.observacao_sobre_o_aluno")), "Evitar flexão");
    await tocarSeHouver(tr("x.salvar"));
    expect(m.patch.mock.calls.some(([u]) => /observacao/.test(u))).toBe(true);
    await tocar(screen.getByLabelText(tr("x.novo_diagnostico")));
    await tocarSeHouver(tr("x.cancelar"));
    const evid = screen.queryByLabelText(tr("x.pesquisar_evidencias_para", { v0: "Carlos Lima" }));
    if (evid) await tocar(evid);
    await tocar(icone("trash-2"));
    expect(m.delete.mock.calls.some(([u]) => /api\/agendamentos\/10/.test(u))).toBe(true);
    await tocar(screen.getByLabelText(tr("x.ocultar_informacoes_de", { v0: "Carlos Lima" })));
  });

  it("professor pesquisa evidências do aluno", async () => {
    logarComo("PROFESSOR", { id: 2 });
    await renderizar(<AulaSheet visible agendamento={dados.agendamentos[0] as any} podeEditar={false} onFechar={jest.fn()} onEditar={jest.fn()} onAlterado={jest.fn()} />);
    await tocar(screen.getAllByText(/^Alunos/).at(-1));
    await tocar(screen.getByLabelText(tr("x.ver_informacoes_de", { v0: "Carlos Lima" })));
    await tocar(screen.getByLabelText(tr("x.pesquisar_evidencias_para", { v0: "Carlos Lima" })));
    expect(screen.getAllByText(/evid/i).length).toBeGreaterThan(0);
  });

  it("aula sem alunos, diagnóstico com erro e exclusão falhando", async () => {
    falhar("get", /diagnosticos/, 500);
    falhar("delete", /agendamentos/, 500, "Não pode excluir");
    falhar("patch", /observacao/, 500);
    await renderizar(<AulaSheet visible agendamento={dados.agendamentos[1] as any} podeEditar onFechar={jest.fn()} onEditar={jest.fn()} onAlterado={jest.fn()} />);
    await tocar(screen.getAllByText(/^Alunos/).at(-1));
    await tocar(screen.getByLabelText(tr("x.ver_informacoes_de", { v0: "Duda Alves" })));
    await tocarSeHouver(tr("x.nao_foi_possivel_carregar_toque_para"));
    await tocar(icone("edit-2"));
    await digitar(screen.getByPlaceholderText(tr("x.observacao_sobre_o_aluno")), "x");
    await tocarSeHouver(tr("x.salvar"));
    await tocarSeHouver(tr("x.cancelar"));
    await tocar(icone("trash-2"));
    await screen.unmount();
    await renderizar(<AulaSheet visible agendamento={dados.agendamentos[2] as any} podeEditar={false} onFechar={jest.fn()} onEditar={jest.fn()} onAlterado={jest.fn()} />);
    await tocar(screen.getAllByText(/^Alunos/).at(-1));
    expect(screen.getByText(tr("x.nenhum_aluno_nesta_aula"))).toBeTruthy();
  });
});

describe("AulaEditSheet", () => {
  it("troca horário, sala, professor e alunos e salva", async () => {
    responder("get", /verificar-pacote/, { possuiPacote: false, temPacote: false, saldo: 0, aulasRestantes: 0 });
    const onSalvo = jest.fn();
    await renderizar(<AulaEditSheet visible agendamento={dados.agendamentos[0] as any} onFechar={jest.fn()} onSalvo={onSalvo} />);
    for (const c of icones("chevron-down").slice(0, 4)) {
      await tocar(c);
      await tocarSeHouver(/^(10:00h?|RPG|Sala 2|Caio Reis)$/);
    }
    await tocar(screen.getByText(tr("x.adicionar")));
    await tocarSeHouver(/Duda Alves/);
    await tocar(icone("trash-2"));
    await tocar(screen.getByText(tr("x.salvar_alteracoes")));
    expect(m.patch.mock.calls.some(([u]) => /api\/agendamentos\/10/.test(u))).toBe(true);
  });

  it("erro com conflitos ao salvar", async () => {
    falhar("patch", /agendamentos/, 409, { erros: ["Professor ocupado"] });
    await renderizar(<AulaEditSheet visible agendamento={dados.agendamentos[1] as any} onFechar={jest.fn()} onSalvo={jest.fn()} />);
    await tocar(screen.getByText(tr("x.salvar_alteracoes")));
    expect(alertas.vistos.some((a) => a.includes(tr("x.erro_ao_salvar_alteracoes")))).toBe(true);
    falhar("patch", /agendamentos/, 500, "Falhou");
    await tocar(screen.getByText(tr("x.salvar_alteracoes")));
    expect(alertas.vistos.some((a) => a.includes("Falhou"))).toBe(true);
    await tocar(icone("x"));
  });
});

describe("SolicitacoesSheet", () => {
  it("confirma e recusa pedidos", async () => {
    const onAlterado = jest.fn();
    const pedidos = [dados.solicitacao, { ...dados.solicitacao, id: 31, professor: null, professorId: null, observacao: null }] as any;
    await renderizar(<SolicitacoesSheet visible pedidos={pedidos} onFechar={jest.fn()} onAlterado={onAlterado} />);
    await tocar(screen.getAllByText(tr("x.confirmar"))[0]);
    await tocarSeHouver("Bia Costa");
    await tocarSeHouver("Sala 1");
    await tocar(screen.getByText(tr("x.voltar")));
    await tocar(screen.getAllByText(tr("x.confirmar"))[0]);
    await tocar(screen.getByText(tr("x.criar_aula")));
    expect(m.post.mock.calls.some(([u]) => /confirmar/.test(u))).toBe(true);
    await tocar(screen.getAllByText(tr("x.recusar"))[0]);
    await digitar(screen.getByPlaceholderText(tr("x.ex_nao_temos_professor_nesse_horario")), "Sem horário");
    await tocar(screen.getByText(tr("x.recusar_pedido")));
    expect(m.post.mock.calls.some(([u]) => /recusar/.test(u))).toBe(true);
    await tocar(screen.getByLabelText(tr("x.fechar")));
  });

  it("lista vazia e erro ao confirmar", async () => {
    falhar("post", /confirmar/, 409, { erro: "Horário ocupado" });
    falhar("get", /opcoes/, 500);
    await renderizar(<SolicitacoesSheet visible pedidos={[dados.solicitacao as any]} onFechar={jest.fn()} onAlterado={jest.fn()} />);
    await tocar(screen.getAllByText(tr("x.confirmar"))[0]);
    await tocarSeHouver(tr("x.criar_aula"));
    await screen.unmount();
    await renderizar(<SolicitacoesSheet visible pedidos={[]} onFechar={jest.fn()} onAlterado={jest.fn()} />);
    expect(screen.getByText(tr("x.nenhum_pedido_esperando_resposta"))).toBeTruthy();
  });
});

describe("AlertaAusencia", () => {
  it("designa substituto e cancela a aula", async () => {
    const onResolvido = jest.fn();
    await renderizar(<AlertaAusencia conflito={dados.conflito as any} podeGerenciar onResolvido={onResolvido} />);
    await tocar(screen.getByLabelText("Designar Caio Reis"));
    expect(m.post.mock.calls.some(([u]) => /substituir/.test(u))).toBe(true);
    await tocar(screen.getByText(tr("x.cancelar_a_aula_agora")));
    await tocar(screen.getByText(tr("x.toque_de_novo_para_confirmar_o")));
    expect(m.post.mock.calls.some(([u]) => /cancelar/.test(u))).toBe(true);
  });

  it("sem substitutos, erros e visão do professor", async () => {
    responder("get", /substitutos/, []);
    falhar("post", /cancelar/, 500);
    await renderizar(<AlertaAusencia conflito={dados.conflito as any} podeGerenciar onResolvido={jest.fn()} />);
    await tocar(screen.getByText(tr("x.cancelar_a_aula_agora")));
    await tocar(screen.getByText(tr("x.toque_de_novo_para_confirmar_o")));
    await screen.unmount();
    falhar("get", /substitutos/, 500);
    await renderizar(<AlertaAusencia conflito={dados.conflito as any} podeGerenciar onResolvido={jest.fn()} />);
    await screen.unmount();
    await renderizar(<AlertaAusencia conflito={dados.conflito as any} podeGerenciar={false} onResolvido={jest.fn()} />);
    expect(screen.getByText(tr("x.aula_sem_professor"))).toBeTruthy();
  });
});
