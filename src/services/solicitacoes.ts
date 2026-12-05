import { tr } from "@/i18n";
import api from "./api";

/** Pedido de aula feito pelo aluno no app (`/api/aluno/solicitacoes`) e a fila da secretaria. */

export type StatusSolicitacao = "PENDENTE" | "CONFIRMADA" | "RECUSADA" | "CANCELADA" | "EXPIRADA";

export interface ProfessorOpcao {
  id: number;
  nome: string;
  foto: string | null;
}

export interface EspecialidadeSolicitavel {
  especialidadeId: number;
  especialidade: string;
  creditosDisponiveis: number;
  professores: ProfessorOpcao[];
}

/** TURMA: aula coletiva com vaga (entra direto). SOLICITAR: horário livre (vai para a secretaria). */
export interface HorarioDisponivel {
  dataHora: string;
  tipo: "TURMA" | "SOLICITAR";
  agendamentoId: number | null;
  professorId: number | null;
  professor: string | null;
  sala: string | null;
  vagas: number | null;
  professores: ProfessorOpcao[];
}

export interface Solicitacao {
  id: number;
  alunoId: number;
  aluno: string;
  especialidadeId: number;
  especialidade: string;
  professorId: number | null;
  professor: string | null;
  dataHora: string;
  observacao: string | null;
  status: StatusSolicitacao;
  agendamentoId: number | null;
  criadoEm: string;
  respondidoEm: string | null;
  respondidoPor: string | null;
  resposta: string | null;
}

export interface ResultadoSolicitacao {
  tipo: "AGENDADA" | "SOLICITADA";
  mensagem: string;
  agendamentoId: number | null;
  solicitacao: Solicitacao | null;
}

export interface OpcoesConfirmacao {
  professores: ProfessorOpcao[];
  salas: { id: number; nome: string; capacidade: number | null }[];
}

export const solicitacoesApi = {
  especialidades: () =>
    api.get<EspecialidadeSolicitavel[]>("api/aluno/solicitacoes/especialidades").then((r) => r.data ?? []),

  horarios: (especialidadeId: number, de: string, ate: string, professorId?: number | null) =>
    api
      .get<HorarioDisponivel[]>("api/aluno/solicitacoes/horarios", {
        params: { especialidadeId, de, ate, ...(professorId ? { professorId } : {}) },
      })
      .then((r) => r.data ?? []),

  solicitar: (dados: {
    especialidadeId: number;
    dataHora: string;
    professorId?: number | null;
    agendamentoId?: number | null;
    observacao?: string | null;
  }) => api.post<ResultadoSolicitacao>("api/aluno/solicitacoes", dados).then((r) => r.data),

  minhas: () => api.get<Solicitacao[]>("api/aluno/solicitacoes").then((r) => r.data ?? []),

  cancelarMinha: (id: number) => api.delete<Solicitacao>(`api/aluno/solicitacoes/${id}`).then((r) => r.data),

  // secretaria e administração
  pendentes: () => api.get<Solicitacao[]>("api/solicitacoes-agendamento").then((r) => r.data ?? []),

  opcoes: (id: number) =>
    api.get<OpcoesConfirmacao>(`api/solicitacoes-agendamento/${id}/opcoes`).then((r) => r.data),

  confirmar: (id: number, professorId?: number | null, salaId?: number | null) =>
    api
      .post<Solicitacao>(`api/solicitacoes-agendamento/${id}/confirmar`, { professorId, salaId })
      .then((r) => r.data),

  recusar: (id: number, motivo?: string | null) =>
    api.post<Solicitacao>(`api/solicitacoes-agendamento/${id}/recusar`, { motivo: motivo || null }).then((r) => r.data),
};

/** Rótulo de cada status no idioma atual (getters: leem a tradução na hora). */
export const ROTULO_STATUS: Record<StatusSolicitacao, string> = {
  get PENDENTE() { return tr("x.aguardando"); },
  get CONFIRMADA() { return tr("x.confirmada"); },
  get RECUSADA() { return tr("x.recusada"); },
  get CANCELADA() { return tr("x.cancelada"); },
  get EXPIRADA() { return tr("x.sem_resposta"); },
};
