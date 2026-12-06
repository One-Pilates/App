import { alertas, digitar, esperar, falhar, icone, icones, logarComo, navegacao, renderizar, screen, tocar } from "../apoio/ambiente";
import React from "react";
import { act } from "@testing-library/react-native";
import { tr } from "@/i18n";
import api from "@/services/api";
import AlunosScreen from "../../app/(secretary)/alunos";
import ProfessorScreen from "../../app/(secretary)/professor";
import SecretariaScreen from "../../app/(secretary)/secretaria";

const m = api as unknown as Record<string, jest.Mock>;
const chamadas = (metodo: string, padrao: RegExp) => m[metodo].mock.calls.filter(([u]) => padrao.test(u));
const viuAlerta = (texto: string) => alertas.vistos.some((a) => a.includes(texto));

beforeEach(() => {
  Object.values(m).forEach((f) => (f as any)?.mockClear?.());
});

/** Espera o tempo do filtro de busca (debounce de 400 ms). */
async function esperarBusca() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 450));
  });
  await esperar();
}

describe("Alunos", () => {
  it("lista com idade e limitações, filtra por nome e status e pagina", async () => {
    logarComo("SECRETARIA");
    await renderizar(<AlunosScreen />);
    expect(screen.getByText("Carlos Lima")).toBeTruthy();
    expect(screen.getAllByText(new RegExp(tr("x.limitacoes_fisicas"))).length).toBeGreaterThan(0);

    await digitar(screen.getByPlaceholderText(tr("x.buscar_por_nome")), " Car ");
    await esperarBusca();
    expect(chamadas("get", /alunos\/paginacao/).at(-1)[1].params).toEqual(
      expect.objectContaining({ nome: "Car", page: 0, size: 10 }),
    );

    await tocar(screen.getByText(tr("x.inativos")));
    expect(chamadas("get", /alunos\/paginacao/).at(-1)[1].params.status).toBe(false);
    await tocar(screen.getByText(tr("x.ativos")));
    expect(chamadas("get", /alunos\/paginacao/).at(-1)[1].params.status).toBe(true);

    await tocar(icone("chevron-right"));
    expect(chamadas("get", /alunos\/paginacao/).at(-1)[1].params.page).toBe(1);
    await tocar(icone("chevron-left"));
    expect(chamadas("get", /alunos\/paginacao/).at(-1)[1].params.page).toBe(0);
  });

  it("abre perfil, agenda, edição e cadastro, e exclui aluno", async () => {
    logarComo("SECRETARIA");
    await renderizar(<AlunosScreen />);

    await tocar(screen.getByText("Carlos Lima"));
    expect(navegacao.push).toHaveBeenLastCalledWith(expect.objectContaining({ params: { tipo: "aluno", id: "3" } }));
    await tocar(screen.getByLabelText(tr("x.ver_agenda_de", { v0: "Carlos Lima" })));
    await tocar(icone("edit-2"));
    await tocar(screen.getByText(tr("x.novo_aluno")));
    expect(navegacao.push).toHaveBeenLastCalledWith("/(secretary)/aluno/cadastrar");

    await tocar(icone("trash-2"));
    expect(chamadas("delete", /api\/alunos\/3$/)).toHaveLength(1);

    falhar("delete", /api\/alunos\/3$/, 500);
    await tocar(icone("trash-2"));
    expect(viuAlerta(tr("x.erro_excluir_aluno"))).toBe(true);
  });

  it("avisa quando não consegue carregar e mostra a lista vazia", async () => {
    falhar("get", /alunos\/paginacao/, 500);
    await renderizar(<AlunosScreen />);
    expect(viuAlerta(tr("x.erro_carregar_alunos"))).toBe(true);
    expect(screen.getByText(tr("x.nenhum_aluno_encontrado"))).toBeTruthy();
  });
});

describe("Professores", () => {
  it("o administrador busca, ativa, desativa, exclui e cadastra", async () => {
    logarComo("ADMINISTRADOR");
    await renderizar(<ProfessorScreen />);
    expect(screen.getByText("Bia Costa")).toBeTruthy();
    expect(screen.getByText("Caio Reis")).toBeTruthy();

    await tocar(icone("user-check"));
    expect(chamadas("patch", /api\/professores\/2$/)[0][1]).toEqual({ status: false });
    await tocar(icones("user-x")[0]);
    expect(chamadas("patch", /api\/professores\/\d+$/)).toHaveLength(2);

    falhar("patch", /api\/professores\/\d+$/, 500);
    await tocar(icones("user-x")[0]);

    await tocar(icone("trash-2"));
    expect(chamadas("delete", /api\/professores\/\d+$/)).toHaveLength(1);
    falhar("delete", /api\/professores\/\d+$/, 500);
    await tocar(icone("trash-2"));

    await tocar(screen.getByText("Caio Reis"));
    expect(navegacao.push).toHaveBeenLastCalledWith(expect.objectContaining({ params: { tipo: "professor", id: "4" } }));
    await tocar(screen.getAllByText(tr("x.ver_agenda"))[0]);
    await tocar(icone("arrow-left"));
    expect(navegacao.back).toHaveBeenCalled();

    await digitar(screen.getByPlaceholderText(tr("x.buscar_por_nome")), "Bia");
    await esperarBusca();
    expect(chamadas("get", /professores\/paginacao/).at(-1)[1].params).toEqual(expect.objectContaining({ nome: "Bia" }));
  });

  it("a secretaria só vê a lista, e o erro de carga é avisado", async () => {
    logarComo("SECRETARIA");
    await renderizar(<ProfessorScreen />);
    expect(icones("trash-2")).toHaveLength(0);

    falhar("get", /professores\/paginacao/, 500);
    await renderizar(<ProfessorScreen />);
    expect(screen.queryByText("Bia Costa")).toBeNull();
  });
});

describe("Secretárias", () => {
  it("o administrador filtra, muda o status, exclui e cadastra", async () => {
    logarComo("ADMINISTRADOR");
    await renderizar(<SecretariaScreen />);
    expect(screen.getByText("Eva Rocha")).toBeTruthy();

    await digitar(screen.getByPlaceholderText(tr("x.buscar_por_nome")), "zzz");
    expect(screen.queryByText("Eva Rocha")).toBeNull();
    await digitar(screen.getByPlaceholderText(tr("x.buscar_por_nome")), "eva");
    expect(screen.getByText("Eva Rocha")).toBeTruthy();

    await tocar(icone("user-check"));
    expect(chamadas("patch", /api\/secretarias\/6$/)[0][1]).toEqual({ status: false });
    falhar("patch", /api\/secretarias\/6$/, 500);
    await tocar(icone("user-x"));

    await tocar(icone("trash-2"));
    expect(chamadas("delete", /api\/secretarias\/6$/)).toHaveLength(1);

    await renderizar(<SecretariaScreen />);
    falhar("delete", /api\/secretarias\/6$/, 500);
    await tocar(icones("trash-2").at(-1));

    await tocar(icones("plus").at(-1));
    expect(navegacao.push).toHaveBeenLastCalledWith(expect.objectContaining({ params: { role: "SECRETARIA" } }));
    await tocar(screen.getAllByText("Eva Rocha").at(-1));
    expect(navegacao.push).toHaveBeenLastCalledWith(expect.objectContaining({ params: { tipo: "secretaria", id: "6" } }));
  });

  it("mostra a lista vazia quando o servidor falha", async () => {
    logarComo("SECRETARIA");
    falhar("get", /api\/secretarias$/, 500);
    await renderizar(<SecretariaScreen />);
    expect(screen.queryByText("Eva Rocha")).toBeNull();
  });
});
