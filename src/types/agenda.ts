// Tipos da agenda (espelham os payloads da API usados no web).

export interface AlunoAgendamento {
  foto?: string | null;
  id: number;

  nome: string;

  observacao?: string | null;

  alunoComLimitacoesFisicas?: boolean;

  status?: string;
}

export interface Agendamento {
  id: number;

  dataHora: string; // 'yyyy-mm-ddTHH:mm:ss' em horário local

  especialidade: string;

  especialidadeId?: number;

  professorNome?: string;

  professor?: string;

  professorId?: number;

  idProfessor?: number;

  salaNome?: string;

  sala?: string;

  salaId?: number;

  alunos?: AlunoAgendamento[];

  /** Professor ausente nesse horário: a aula espera um substituto até o prazo. */
  conflitoAusencia?: ConflitoAusencia | null;
}

export type StatusConflitoAusencia = "PENDENTE" | "SUBSTITUIDO" | "CANCELADA" | "RESOLVIDO";

export interface ConflitoAusencia {
  id: number;

  agendamentoId: number;

  professorAusenteId: number;

  professorAusente: string;

  dataHoraAula: string;

  descricaoAula: string;

  /** Até quando dá para designar outro professor; depois disso a aula é cancelada. */
  prazo: string;

  status: StatusConflitoAusencia;

  resolvidoPor?: string | null;

  desfecho?: string | null;
}

export interface HistoricoAula {
  id: number;

  acao: "CONFLITO_AUSENCIA" | "PROFESSOR_TROCADO" | "CANCELADA" | "CONFLITO_RESOLVIDO";

  autor: string;

  detalhe: string;

  registradoEm: string;
}

export interface Ausencia {
  id: number;

  professorId?: number;

  dataInicio: string;

  dataFim: string;

  motivo?: string;
}

export interface Sala {
  id: number;

  nome: string;
}

export interface Especialidade {
  id: number;

  nome: string;
}

export interface ProfessorResumo {
  id: number;

  nome: string;
}

// Item renderizado na lista do dia: aula ou bloco de ausência.

export type ItemAgenda =
  | { tipo: "aula"; id: string; hora: string; agendamento: Agendamento }
  | { tipo: "ausencia"; id: string; hora: string; ausencia: Ausencia };
