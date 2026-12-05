import api from "@/services/api";

export type TipoNotificacaoApi =
  | "AULA_AGENDADA"
  | "AULA_CANCELADA"
  | "CONFIRMAR_PRESENCA"
  | "PRESENCA_CONFIRMADA"
  | "PRESENCA_CANCELADA"
  | "AUSENCIA_PROFESSOR"
  | "SUBSTITUTO_NECESSARIO"
  | "LEMBRETE_SUBSTITUTO"
  | "PROFESSOR_SUBSTITUIDO"
  | "SOLICITACAO_AGENDAMENTO"
  | "SOLICITACAO_CONFIRMADA"
  | "SOLICITACAO_RECUSADA";

export interface NotificacaoApi {
  id: number;
  tipo: TipoNotificacaoApi;
  titulo: string;
  mensagem: string;
  agendamentoId: number | null;
  lida: boolean;
  criadaEm: string;
}

/** Sininho e push (backend: /api/notificacoes). */
export const notificacoesApi = {
  listar: () => api.get<NotificacaoApi[]>("api/notificacoes").then((r) => r.data),
  naoLidas: () =>
    api.get<{ naoLidas: number }>("api/notificacoes/nao-lidas").then((r) => r.data.naoLidas ?? 0),
  marcarLida: (id: number) => api.patch(`api/notificacoes/${id}/lida`),
  marcarTodas: () => api.patch("api/notificacoes/lidas"),
  registrarDispositivo: (token: string) => api.post("api/notificacoes/dispositivos", { token }),
  removerDispositivo: (token: string) =>
    api.delete("api/notificacoes/dispositivos", { params: { token } }),
};
