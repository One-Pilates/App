/** Créditos do aluno: + e − mudam o rascunho; salvar envia o saldo. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

jest.mock("@/services/creditos", () => ({
  ...jest.requireActual("@/services/creditos"),
  creditosApi: {
    doAluno: jest.fn(() =>
      Promise.resolve([{ especialidadeId: 1, especialidade: "Pilates", restantes: 2, utilizados: 1, agendados: 0 }]),
    ),
    definirSaldo: jest.fn(() => Promise.resolve()),
  },
}));

import { creditosApi } from "@/services/creditos";
import { tr } from "@/i18n";
import { ThemeProvider } from "@/contexts/ThemeContext";
import CreditosAlunoSecao from "@/components/creditos/CreditosAlunoSecao";

it("ajusta e salva o saldo", async () => {
  await render(
    <ThemeProvider>
      <CreditosAlunoSecao alunoId={3} />
    </ThemeProvider>,
  );
  await act(async () => new Promise((r) => setTimeout(r, 0)));
  const mais = screen.getByLabelText(tr("x.adicionar_um_credito_de", { v0: "Pilates" }));
  await act(async () => fireEvent.press(mais));
  await act(async () => fireEvent.press(mais));
  await act(async () => fireEvent.press(screen.getByLabelText(tr("x.tirar_um_credito_de", { v0: "Pilates" }))));
  const campo = screen.getByLabelText(tr("x.creditos_de", { v0: "Pilates" }));
  expect(campo.props.value).toBe("3");
  await act(async () => fireEvent.changeText(campo, "abc"));
  await act(async () => fireEvent.press(screen.getByLabelText(tr("x.tirar_um_credito_de", { v0: "Pilates" }))));
  expect(screen.getByLabelText(tr("x.creditos_de", { v0: "Pilates" })).props.value).toBe("0");
  await screen.unmount();
  expect(creditosApi.doAluno).toHaveBeenCalledWith(3);
});
