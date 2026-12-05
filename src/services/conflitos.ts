import { tr } from "@/i18n";
import api from "./api";
import type { ConflitoAusencia, HistoricoAula, ProfessorResumo } from "@/types/agenda";

/** Aulas sem professor por ausência (backend: /api/conflitos-ausencia) e histórico da aula. */
export const conflitosApi = {
  pendentes: () => api.get<ConflitoAusencia[]>("api/conflitos-ausencia").then((r) => r.data),
  substitutos: (id: number) =>
    api.get<ProfessorResumo[]>(`api/conflitos-ausencia/${id}/substitutos`).then((r) => r.data),
  substituir: (id: number, professorId: number) =>
    api.post<ConflitoAusencia>(`api/conflitos-ausencia/${id}/substituir`, { professorId }).then((r) => r.data),
  cancelar: (id: number, motivo?: string) =>
    api.post(`api/conflitos-ausencia/${id}/cancelar`, { motivo: motivo || null }),
  historico: (agendamentoId: number) =>
    api.get<HistoricoAula[]>(`api/agendamentos/${agendamentoId}/historico`).then((r) => r.data),
};

/** "08/12 às 09:00" a partir de 'yyyy-mm-ddTHH:mm[:ss]' (horário local, sem fuso). */
export function dataHoraCurta(iso?: string | null): string {
  if (!iso || iso.length < 16) return "";
  return tr("x.data_hora_curta", { d: iso.substring(8, 10), m: iso.substring(5, 7), h: iso.substring(11, 16) });
}

/** Mensagem de erro do backend, quando houver. */
export function mensagemErro(e: any, padrao: string): string {
  const d = e?.response?.data;
  return (typeof d === "string" ? d : d?.mensagem || d?.message || d?.erro) || padrao;
}
