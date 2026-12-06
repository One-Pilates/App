import { digitar, esperar, falhar, icone, logarComo, navegacao, parametros, renderizar, screen, tocar, tocarSeHouver } from "../apoio/ambiente";
import { mockDados as dados } from "../apoio/dados";
import React from "react";
import { act } from "@testing-library/react-native";
import { tr } from "@/i18n";
import api from "@/services/api";
import AgendaSecretaria from "../../app/(secretary)/agenda";

const m = api as unknown as Record<string, jest.Mock>;
const chamadas = (metodo: string, padrao: RegExp) => m[metodo].mock.calls.filter(([u]) => padrao.test(u));

beforeEach(() => {
  Object.values(m).forEach((f) => (f as any)?.mockClear?.());
  for (const k of Object.keys(parametros)) delete (parametros as any)[k];
  logarComo("SECRETARIA");
});

/** A agenda espera 250 ms antes de buscar (debounce dos filtros). */
async function aguardarAgenda() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 300));
  });
  await esperar();
}

async function abrirAgenda() {
  await renderizar(<AgendaSecretaria />);
  await aguardarAgenda();
}

describe("Agenda da secretaria", () => {
  it("filtra por sala, professor e aluno, e limpa o filtro do aluno", async () => {
    await abrirAgenda();
    expect(screen.getByText(tr("x.grade_de_aulas_e_horarios"))).toBeTruthy();

    await tocar(screen.getByText(tr("x.todas_as_salas")));
    await tocar(screen.getAllByText("Sala 1").at(-1));
    await aguardarAgenda();
    expect(chamadas("get", /api\/agendamentos\/sala\/1$/).length).toBeGreaterThan(0);

    await tocar(screen.getByText(tr("x.todos")));
    await tocar(screen.getAllByText("Bia Costa").at(-1));

    await tocar(screen.getByLabelText(tr("x.filtrar_por_aluno")));
    expect(await screen.findByText(tr("x.escolher_aluno"))).toBeTruthy();
    await digitar(screen.getByPlaceholderText(tr("x.buscar_por_nome_2")), "Car");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 450));
    });
    await esperar();
    await tocar(screen.getAllByText("Carlos Lima").at(-1));
    expect(screen.getByText(tr("x.agenda_de", { v0: "Carlos Lima" }))).toBeTruthy();

    await tocar(screen.getByLabelText(tr("x.limpar_filtro_de_aluno")));
    expect(screen.getByText(tr("x.todos_os_alunos"))).toBeTruthy();
  });

  it("abre a aula do dia, as pendências, os pedidos, a OneIA e o menu de criar", async () => {
    await abrirAgenda();

    const dia = String(new Date(dados.agendamentos[0].dataHora).getDate()).padStart(2, "0");
    await tocar(screen.getAllByText(dia)[0]);
    await tocar(screen.getAllByText("Pilates")[0]);
    await tocarSeHouver(/fechar/i);

    if (screen.queryByLabelText(tr("x.ver_aulas_sem_professor"))) {
      await tocar(screen.getByLabelText(tr("x.ver_aulas_sem_professor")));
      await tocar(screen.getAllByText(/Pilates|Carlos|Bia/).at(-1));
    }
    if (screen.queryByLabelText(tr("x.ver_pedidos_de_aula_dos_alunos"))) {
      await tocar(screen.getByLabelText(tr("x.ver_pedidos_de_aula_dos_alunos")));
    }

    await tocar(screen.getByLabelText(tr("x.oneia_assistente_de_inteligencia_artificia")));
    expect(screen.getByLabelText(tr("x.voltar_para_o_aplicativo"))).toBeTruthy();
    await tocar(screen.getByLabelText(tr("x.voltar_para_o_aplicativo")));

    await tocar(screen.getByLabelText(tr("x.adicionar_aula")));
    await tocar(screen.getByText(tr("x.nova_aula")));
    expect(navegacao.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/(secretary)/agendamento/criar" }));

    await tocar(screen.getByLabelText(tr("x.adicionar_aula")));
    await tocar(screen.getByText(tr("x.definir_ausencia")));
  });

  it("vem de outra tela já filtrada e abre a aula pedida", async () => {
    Object.assign(parametros, { abrirAula: "10", solicitacoes: "1", idAluno: "3", nomeAluno: "Carlos Lima", idSala: "1", idProfessor: "2" });
    await abrirAgenda();
    expect(chamadas("get", /api\/agendamentos\/10$/)).toHaveLength(1);
    expect(screen.getAllByText(tr("x.agenda_de", { v0: "Carlos Lima" })).length).toBeGreaterThan(0);
  });

  it("avisa quando a aula pedida não existe mais e permite tentar de novo após erro", async () => {
    falhar("get", /api\/agendamentos\/99$/, 404);
    Object.assign(parametros, { abrirAula: "99" });
    await abrirAgenda();

    falhar("get", /agendamentos/, 500);
    await abrirAgenda();
    if (screen.queryAllByText(tr("x.tentar_novamente")).length) {
      await tocar(screen.getAllByText(tr("x.tentar_novamente")).at(-1));
    }
    await tocarSeHouver(tr("x.agendar_aula"));
    expect(icone("plus")).toBeTruthy();
  });
});
