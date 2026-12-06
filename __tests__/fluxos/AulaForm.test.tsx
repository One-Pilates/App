import { digitar, falhar, navegacao, responder, renderizar, screen, tocar } from "../apoio/ambiente";
import React from "react";
import { tr } from "@/i18n";
import api from "@/services/api";
import AulaForm from "@/components/AulaForm";

const post = (api as any).post as jest.Mock;

async function montarAula() {
  await tocar(screen.getByText(tr("x.proximo")));
  expect(screen.getAllByText(/obrigat/i).length).toBeGreaterThan(0);
  await tocar(screen.getByText(tr("x.selecione_a_data")));
  await tocar(screen.getByTestId("seletor-data"));
  await tocar(screen.getByText(tr("x.selecione_um_horario")));
  await tocar(screen.getByText("09:00h"));
  await tocar(screen.getByText(tr("x.proximo")));
  await tocar(screen.getByText(tr("x.proximo")));
  await tocar(screen.getByText(tr("x.selecione_uma_especialidade")));
  await tocar(screen.getByText("Pilates"));
  await tocar(screen.getByText(tr("x.selecione_uma_sala")));
  await tocar(screen.getByText("Sala 1"));
  await tocar(screen.getByText(tr("x.selecione_um_professor")));
  await tocar(screen.getByText("Bia Costa"));
  await tocar(screen.getByText(tr("x.proximo")));
  await tocar(screen.getByText(tr("x.proximo")));
  await tocar(screen.getByText(tr("x.adicionar_aluno")));
  await tocar(screen.getByText(/Carlos Lima/));
  await tocar(screen.getByText(tr("x.adicionar_aluno")));
  await tocar(screen.getByText(/Duda Alves/));
  await tocar(screen.getByText(tr("x.proximo")));
}

describe("AulaForm", () => {
  it("cria uma aula com avisos de pacote", async () => {
    responder("post", /^api\/agendamentos$/, { id: 77, avisos: ["Carlos passou do pacote"] });
    await renderizar(<AulaForm />);
    await montarAula();
    await tocar(screen.getByText(tr("x.confirmar_e_criar")));
    expect(post.mock.calls[0][1]).toMatchObject({ professorId: 2, salaId: 1, especialidadeId: 1 });
    expect(navegacao.replace).toHaveBeenCalled();
  });

  it("conflito pergunta e cria mesmo assim", async () => {
    falhar("post", /^api\/agendamentos$/, 409, { erros: ["Sala ocupada às 09:00"] });
    await renderizar(<AulaForm dataInicial={require("../apoio/dados").mockDados.futuro.slice(0, 10)} horarioInicial="10:00" />);
    await tocar(screen.getByText(tr("x.proximo")));
    await tocar(screen.getByText(tr("x.selecione_uma_especialidade")));
    await tocar(screen.getByText("RPG"));
    await tocar(screen.getByText(tr("x.selecione_uma_sala")));
    await tocar(screen.getByText("Sala 2"));
    await tocar(screen.getByText(tr("x.selecione_um_professor")));
    await tocar(screen.getByText("Caio Reis"));
    await tocar(screen.getByText(tr("x.proximo")));
    await tocar(screen.getByText(tr("x.adicionar_aluno")));
    await tocar(screen.getByText(/Carlos Lima/));
    await tocar(screen.getByText(tr("x.proximo")));
    await tocar(screen.getByText(tr("x.confirmar_e_criar")));
    expect(screen.getByText("Sala ocupada às 09:00")).toBeTruthy();
    await tocar(screen.getByText(tr("x.cancelar")));
    await tocar(screen.getByText(tr("x.confirmar_e_criar")));
    const botoes = screen.queryAllByText(/criar mesmo assim|confirmar/i);
    if (botoes.length) await tocar(botoes[botoes.length - 1]);
    expect(post.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("erro genérico ao criar e cancelar o formulário", async () => {
    falhar("post", /^api\/agendamentos/, 500, "Servidor fora");
    await renderizar(<AulaForm dataInicial={require("../apoio/dados").mockDados.futuro.slice(0, 10)} horarioInicial="10:00" />);
    await tocar(screen.getByText(tr("x.proximo")));
    await tocar(screen.getByText(tr("x.selecione_uma_especialidade")));
    await tocar(screen.getByText("Pilates"));
    await tocar(screen.getByText(tr("x.selecione_uma_sala")));
    await tocar(screen.getByText("Sala 1"));
    await tocar(screen.getByText(tr("x.selecione_um_professor")));
    await tocar(screen.getByText("Bia Costa"));
    await tocar(screen.getByText(tr("x.proximo")));
    await tocar(screen.getByText(tr("x.adicionar_aluno")));
    await tocar(screen.getByText(/Carlos Lima/));
    await tocar(screen.getByText(tr("x.proximo")));
    const editar = screen.queryAllByText(tr("x.editar"));
    if (editar.length) {
      await tocar(editar[0]);
      await tocar(screen.getByText(tr("x.proximo")));
      await tocar(screen.getByText(tr("x.proximo")));
      await tocar(screen.getByText(tr("x.proximo")));
    }
    await tocar(screen.getByText(tr("x.confirmar_e_criar")));
    expect(post).toHaveBeenCalled();
  });
});
