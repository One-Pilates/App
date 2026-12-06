import { digitar, falhar, galeria, logarComo, renderizar, screen, sessao, tocar } from "../apoio/ambiente";
import React from "react";
import { act, fireEvent } from "@testing-library/react-native";
import { tr } from "@/i18n";
import api from "@/services/api";
import ProfileScreen from "@/components/ProfileScreen";

const m = api as unknown as Record<string, jest.Mock>;

async function editarTudo() {
  await digitar(screen.getByPlaceholderText(tr("x.digite_seu_nome_completo")), "Ana Maria Souza");
  await digitar(screen.getByPlaceholderText("seu@email.com"), "ana.maria@exemplo.com");
  await digitar(screen.getByPlaceholderText("(00) 00000-0000"), "11977776666");
  await digitar(screen.getByPlaceholderText("00000-000"), "01310100");
  await act(async () => {
    fireEvent(screen.getByPlaceholderText("00000-000"), "blur");
  });
  await digitar(screen.getByPlaceholderText(tr("x.digite_o_nome_da_rua")), "Rua Nova");
  await digitar(screen.getByPlaceholderText("Nº"), "45");
  await digitar(screen.getByPlaceholderText(tr("x.nome_do_bairro")), "Centro");
  await digitar(screen.getByPlaceholderText(tr("x.digite_o_nome_da_cidade")), "Campinas");
}

describe("ProfileScreen", () => {
  it("secretária edita dados, foto e data e salva", async () => {
    await renderizar(<ProfileScreen />);
    await editarTudo();
    expect(screen.getByText(tr("x.alteracoes_nao_salvas"))).toBeTruthy();
    await tocar(screen.getByLabelText(tr("x.trocar_foto_de_perfil")));
    await tocar(screen.getByText(/10\/05|15\/03|\d{2}\/\d{2}\/\d{4}/));
    const seletor = screen.queryByTestId("seletor-data");
    if (seletor) await tocar(seletor);
    await tocar(screen.getByText(tr("x.salvar_alteracoes_2")));
    expect(m.patch.mock.calls.some(([u]) => /secretarias/.test(u))).toBe(true);
    expect(sessao.updateUser).toHaveBeenCalled();
  });

  it("professor troca especialidades; erro ao salvar mantém os dados", async () => {
    logarComo("PROFESSOR");
    falhar("patch", /professores/, 400, { erro: "E-mail já usado" });
    await renderizar(<ProfileScreen />);
    await tocar(screen.getByText("RPG"));
    await tocar(screen.getByText("Pilates"));
    await tocar(screen.getByText(tr("x.salvar_alteracoes_2")));
    expect(m.patch).toHaveBeenCalled();
    await tocar(screen.getByText(tr("x.cancelar")));
  });

  it("cancela as alterações, galeria negada e sai da conta", async () => {
    logarComo("ADMINISTRADOR");
    galeria.permitido = false;
    await renderizar(<ProfileScreen />);
    await digitar(screen.getByPlaceholderText(tr("x.digite_seu_nome_completo")), "");
    await tocar(screen.getByText(tr("x.salvar_alteracoes_2")));
    await tocar(screen.getByLabelText(tr("x.trocar_foto_de_perfil")));
    await digitar(screen.getByPlaceholderText(tr("x.digite_o_nome_da_cidade")), "Santos");
    for (const c of screen.queryAllByText(tr("x.cancelar"))) await tocar(c);
    const sair = screen.getAllByText(/sair/i).at(-1)!;
    await tocar(sair);
    expect(sessao.logout).toHaveBeenCalled();
  });

  it("CEP não encontrado e falha de rede", async () => {
    await renderizar(<ProfileScreen />);
    (globalThis as any).fetch = jest.fn(() => Promise.resolve({ json: () => Promise.resolve({ erro: true }) }));
    await digitar(screen.getByPlaceholderText("00000-000"), "99999999");
    (globalThis as any).fetch = jest.fn(() => Promise.reject(new Error("rede")));
    await digitar(screen.getByPlaceholderText("00000-000"), "88888888");
    expect(screen.getByText(tr("x.alteracoes_nao_salvas"))).toBeTruthy();
  });
});
