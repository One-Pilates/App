/** Ficha de saúde: marcar resolvido, excluir diagnóstico e remover estudo recarregam a lista. */
import React from "react";
import { Alert } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

jest.mock("@/services/saude", () => ({
  ...jest.requireActual("@/services/saude"),
  saudeApi: {
    diagnosticos: jest.fn(() =>
      Promise.resolve([{ id: 1, alunoId: 3, condicao: "Hérnia de disco", regiaoCorporal: "COLUNA_LOMBAR", ativo: true }]),
    ),
    evidencias: jest.fn(() =>
      Promise.resolve([{ id: 2, titulo: "Estudo X", link: "https://pubmed.ncbi.nlm.nih.gov/1/", ano: 2024 }]),
    ),
    atualizarDiagnostico: jest.fn(() => Promise.resolve()),
    excluirDiagnostico: jest.fn(() => Promise.resolve()),
    removerEvidencia: jest.fn(() => Promise.resolve()),
  },
}));

import { saudeApi } from "@/services/saude";
import { tr } from "@/i18n";
import { ThemeProvider } from "@/contexts/ThemeContext";
import SaudeAlunoSecao from "@/components/saude/SaudeAlunoSecao";

const s = saudeApi as unknown as Record<string, jest.Mock>;
const espera = () => act(async () => new Promise((r) => setTimeout(r, 0)));

it("ações da ficha recarregam os dados", async () => {
  jest.spyOn(Alert, "alert").mockImplementation((_t, _m, botoes) => {
    void botoes?.find((b) => b.style === "destructive")?.onPress?.();
  });
  await render(
    <ThemeProvider>
      <SaudeAlunoSecao alunoId={3} podeVerEvidencias />
    </ThemeProvider>,
  );
  await espera();
  expect(screen.getByText("Hérnia de disco")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByText(tr("x.marcar_resolvido"))));
  await espera();
  await act(async () => fireEvent.press(screen.getAllByLabelText(tr("x.excluir"))[0]));
  await espera();
  await act(async () => fireEvent.press(screen.getAllByLabelText(tr("x.remover"))[0]));
  await espera();
  expect(s.atualizarDiagnostico).toHaveBeenCalledWith(3, 1, { ativo: false });
  expect(s.excluirDiagnostico).toHaveBeenCalledWith(3, 1);
  expect(s.removerEvidencia).toHaveBeenCalledWith(3, 2);
  expect(s.diagnosticos.mock.calls.length).toBeGreaterThanOrEqual(4);
  await screen.unmount();
});
