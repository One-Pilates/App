/** Conversa com a IA: as respostas em Markdown/HTML viram texto, títulos, listas, rótulos e tabelas. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }), router: { push: jest.fn() } }));
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1, nome: "Ana", role: "SECRETARIA" }, signed: true }),
}));
jest.mock("expo-audio", () => ({
  useAudioRecorder: () => ({ prepareToRecordAsync: jest.fn(), record: jest.fn(), stop: jest.fn(), uri: null }),
  AudioModule: { requestRecordingPermissionsAsync: jest.fn(() => Promise.resolve({ granted: false })) },
  RecordingPresets: { HIGH_QUALITY: {} },
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("@/services/ia", () => ({
  conversarComAgenteTexto: jest.fn(),
  conversarComAgenteAudio: jest.fn(),
  listarConversasIA: jest.fn(() => Promise.resolve([])),
  obterConversaIA: jest.fn(),
  excluirConversaIA: jest.fn(() => Promise.resolve()),
}));

import { conversarComAgenteTexto } from "@/services/ia";
import { tr } from "@/i18n";
import { ThemeProvider } from "@/contexts/ThemeContext";
import AssistenteIASheet from "@/components/agenda/AssistenteIASheet";

const enviar = conversarComAgenteTexto as jest.Mock;
const metricas = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

const RESPOSTAS = [
  "### Resumo da semana\n\n***Destaques***\n\n- Aula de **Pilates** às 09:00\n* Sala 2 livre\n1. Confirmar presença\n2) Ligar para o aluno\n\nTexto comum com `código` e _ênfase_.",
  "| Aluno | Horário |\n| --- | :---: |\n| Ana | 09:00 |\n| Bia | 10:00 |",
  "<p><strong>Aluno:</strong> Carlos</p><p><b>Horário</b>: 09:00</p><p><strong>Sala:</strong> 2</p>",
  "<h3>Agenda</h3><ul><li>Item &amp; outro</li></ul><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>",
  "TEXTO EM CAIXA ALTA DO RPG DE SÃO PAULO em 05/12/2026",
];

describe("AssistenteIASheet", () => {
  it("mostra cada tipo de resposta e o erro", async () => {
    for (const r of RESPOSTAS) enviar.mockResolvedValueOnce({ resposta: r, passos: [{ texto: "Consultou a agenda", status: "CONCLUIDA" }], conversaId: 3 });
    enviar.mockRejectedValueOnce(new Error("<b>Falha</b> ao responder"));

    await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <ThemeProvider>
          <AssistenteIASheet visible onFechar={jest.fn()} onAlterado={jest.fn()} />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
    for (let i = 0; i <= RESPOSTAS.length; i++) {
      await act(async () => {
        fireEvent.changeText(screen.getByPlaceholderText(tr("x.peca_para_a_oneia")), `pergunta ${i}`);
      });
      await act(async () => {
        fireEvent.press(screen.getByLabelText(tr("x.enviar_mensagem")));
        await new Promise((r) => setTimeout(r, 0));
      });
    }
    expect(enviar).toHaveBeenCalledTimes(RESPOSTAS.length + 1);
    expect(screen.getByText(/Carlos/)).toBeTruthy();
    expect(screen.getByText(/Falha ao responder/)).toBeTruthy();
    await screen.unmount();
  });
});
