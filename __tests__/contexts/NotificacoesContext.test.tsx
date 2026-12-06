const mockUsuario = { atual: { id: 1, role: "ALUNO" } as any };
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: mockUsuario.atual, signed: !!mockUsuario.atual }),
}));
jest.mock("@/utils/notificacoesNativas", () => ({
  configurarNotificacoes: jest.fn(),
  pedirPermissao: jest.fn(() => Promise.resolve(true)),
  obterTokenPush: jest.fn(() => Promise.resolve("push-token")),
  mostrarAgora: jest.fn(() => Promise.resolve()),
  agendarLembretes48h: jest.fn(() => Promise.resolve([7])),
}));
jest.mock("@/services/notificacoes", () => ({
  notificacoesApi: {
    listar: jest.fn(),
    naoLidas: jest.fn(),
    marcarLida: jest.fn(() => Promise.reject(new Error("x"))),
    marcarTodas: jest.fn(() => Promise.reject(new Error("x"))),
    registrarDispositivo: jest.fn(() => Promise.reject(new Error("sem push"))),
  },
}));
jest.mock("@/services/aluno", () => ({ alunoApi: { aulas: jest.fn(() => Promise.resolve([])) } }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ router: { push: (...a: any[]) => mockPush(...a) } }));
const mockOuvintes: ((r: any) => void)[] = [];
jest.mock("expo-notifications", () => ({
  addNotificationResponseReceivedListener: (f: (r: any) => void) => {
    mockOuvintes.push(f);
    return { remove: jest.fn() };
  },
}));

import React from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { notificacoesApi } from "@/services/notificacoes";
import { mostrarAgora } from "@/utils/notificacoesNativas";
import { NotificacoesProvider, rotaNotificacoes, useNotificacoesApp } from "@/contexts/NotificacoesContext";

const napi = notificacoesApi as unknown as Record<string, jest.Mock>;
const wrapper = ({ children }: { children: React.ReactNode }) => <NotificacoesProvider>{children}</NotificacoesProvider>;
const notif = (id: number, extra = {}) => ({ id, tipo: "AVISO", titulo: "T", mensagem: "M", lida: false, ...extra });

beforeEach(async () => {
  await AsyncStorage.clear();
  mockPush.mockReset();
  mockOuvintes.length = 0;
  Platform.OS = "android";
});

describe("NotificacoesContext", () => {
  it("rota por perfil", () => {
    expect(rotaNotificacoes("aluno")).toContain("aluno");
    expect(rotaNotificacoes("PROFESSOR")).toContain("teacher");
    expect(rotaNotificacoes(null)).toContain("secretary");
  });

  it("carrega, avisa as novas e marca lidas", async () => {
    await AsyncStorage.setItem("@onepilates_notif_visto:ALUNO:1", "1");
    napi.naoLidas.mockResolvedValue(2);
    napi.listar.mockResolvedValue([notif(1), notif(2), notif(3, { tipo: "CONFIRMAR_PRESENCA", agendamentoId: 7 })]);
    const { result, unmount } = await renderHook(() => useNotificacoesApp(), { wrapper });
    await waitFor(() => expect(result.current.itens).toHaveLength(3));
    expect(result.current.naoLidas).toBe(3);
    expect(mostrarAgora).toHaveBeenCalledTimes(1);
    await act(() => result.current.marcarComoLida(1));
    expect(result.current.naoLidas).toBe(2);
    await act(() => result.current.marcarTodasComoLidas());
    expect(result.current.naoLidas).toBe(0);
    await act(() => result.current.recarregar());
    await unmount();
  });

  it("toque na notificação abre a tela certa", async () => {
    napi.naoLidas.mockRejectedValue(new Error("x"));
    const toque = (data: any) => mockOuvintes.at(-1)!({ notification: { request: { content: { data } } } });
    mockUsuario.atual = { id: 1, role: "ALUNO" };
    let h = await renderHook(() => useNotificacoesApp(), { wrapper });
    await act(async () => toque({ agendamentoId: 9 }));
    await act(async () => toque({ tipo: "SOLICITACAO_CONFIRMADA" }));
    await act(async () => toque({}));
    await h.unmount();
    mockUsuario.atual = { id: 2, role: "SECRETARIA" };
    h = await renderHook(() => useNotificacoesApp(), { wrapper });
    await act(async () => toque({ tipo: "SOLICITACAO_AGENDAMENTO" }));
    await act(async () => toque({ tipo: "SUBSTITUTO_NECESSARIO", agendamentoId: 4 }));
    await act(async () => toque(undefined));
    expect(mockPush).toHaveBeenCalledTimes(6);
    await h.unmount();
  });

  it("sem usuário não consulta nada", async () => {
    mockUsuario.atual = null;
    napi.listar.mockClear();
    const { result } = await renderHook(() => useNotificacoesApp(), { wrapper });
    await act(() => result.current.recarregar());
    expect(napi.listar).not.toHaveBeenCalled();
    mockUsuario.atual = { id: 1, role: "ALUNO" };
  });
});
