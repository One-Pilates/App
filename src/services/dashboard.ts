import axios from 'axios';
import api from './api';
import { idiomaAtual, localeAtual, tr } from '@/i18n';
import type { DashboardAluno } from './aluno';

export const DASHBOARD_PERIODS = [
  { value: 7, get label() { return tr('x.n_dias', { v0: 7 }); } },
  { value: 30, get label() { return tr('x.n_dias', { v0: 30 }); } },
  { value: 90, get label() { return tr('x.n_dias', { v0: 90 }); } },
] as const;

/** Chaves internas dos dias (não exibir: use rotuloDiaCurto). */
export const WEEKDAY_SHORT_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

const IDX_CURTO: Record<string, number> = { Dom: 0, Seg: 1, Ter: 2, Qua: 3, Qui: 4, Sex: 5, 'Sáb': 6 };

function diaDaSemana(idx: number, formato: 'short' | 'long'): string {
  // 07/01/2024 foi domingo
  const t = new Date(2024, 0, 7 + idx).toLocaleDateString(localeAtual(), { weekday: formato });
  return t.charAt(0).toUpperCase() + t.slice(1).replace(/\.$/, '');
}

/** Rótulos dos dias para os gráficos, no idioma atual. */
export function rotulosDiasCurtos(): string[] {
  return WEEKDAY_SHORT_LABELS.map((_, i) => diaDaSemana(i, 'short'));
}

export type TeacherDashboardResponse = {
  kpisProfessorDTO?: {
    qtdTotalSessoesRealizadas?: number | string | null;
    qtdAlunosAtendidos?: number | string | null;
    diaSemanaComMaiorAtendimento?: string | null;
    especialidadeMaisRequisitada?: string | null;
  } | null;
  agendamentosPorDiasDTO?: DiaItem[] | null;
  aulasPorEspecialidadesDTO?: EspItem[] | null;
};

export type SecretaryDashboardResponse = {
  agendamentosPorDias?: DiaItem[] | null;
  qtdSessoesPorProfessor?: ProfItem[] | null;
  qtdDeAlunosAtendidos?: number | string | null;
};

export type DiaItem = {
  diaSemana?: string;
  totalAgendamentos?: number | string;
};

export type EspItem = {
  especialidade?: string;
  percentualAulas?: number | string;
};

export type ProfItem = {
  nomeProfessor?: string;
  totalAgendamentosPorProfessor?: number | string;
};

export type TeacherDashboardView = {
  kpis: {
    sessoes: string;
    alunos: string;
    diaMaior: string;
    especialidade: string;
  };
  weekly: number[];
  top: { name: string; percent: number }[];
  hasData: boolean;
};

export type SecretaryDashboardView = {
  kpis: {
    sessoes: string;
    alunos: string;
    diaMaior: string;
    professorMaior: string;
  };
  weekly: number[];
  pie: { name: string; value: number; percent: number }[];
  hasData: boolean;
};

function normalizeKey(value: string | null | undefined): string {
  return (value || '')
    .toString()
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function toNumber(value: unknown, fallback = 0): number {
  if (value == null || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

const TO_SHORT: Record<string, string> = {
  sunday: 'Dom',
  domingo: 'Dom',
  monday: 'Seg',
  'segunda-feira': 'Seg',
  segunda: 'Seg',
  tuesday: 'Ter',
  'terca-feira': 'Ter',
  terca: 'Ter',
  wednesday: 'Qua',
  'quarta-feira': 'Qua',
  quarta: 'Qua',
  thursday: 'Qui',
  'quinta-feira': 'Qui',
  quinta: 'Qui',
  friday: 'Sex',
  'sexta-feira': 'Sex',
  sexta: 'Sex',
  saturday: 'Sáb',
  sabado: 'Sáb',
};

const TO_LONG_PT: Record<string, string> = {
  sunday: 'Domingo',
  domingo: 'Domingo',
  monday: 'Segunda-feira',
  'segunda-feira': 'Segunda-feira',
  segunda: 'Segunda-feira',
  tuesday: 'Terça-feira',
  'terca-feira': 'Terça-feira',
  terca: 'Terça-feira',
  wednesday: 'Quarta-feira',
  'quarta-feira': 'Quarta-feira',
  quarta: 'Quarta-feira',
  thursday: 'Quinta-feira',
  'quinta-feira': 'Quinta-feira',
  quinta: 'Quinta-feira',
  friday: 'Sexta-feira',
  'sexta-feira': 'Sexta-feira',
  sexta: 'Sexta-feira',
  saturday: 'Sábado',
  sabado: 'Sábado',
};

export function weekdayToShort(diaSemana: string | null | undefined): string | undefined {
  return TO_SHORT[normalizeKey(diaSemana)];
}

export function weekdayToLongPt(diaSemana: string | null | undefined): string {
  const curto = TO_SHORT[normalizeKey(diaSemana)];
  if (!curto) return '';
  return idiomaAtual() === 'pt' ? TO_LONG_PT[normalizeKey(diaSemana)] : diaDaSemana(IDX_CURTO[curto], 'long');
}

export function weeklySeries(dias: DiaItem[]): number[] {
  return WEEKDAY_SHORT_LABELS.map((label) =>
    dias.reduce(
      (total, item) =>
        weekdayToShort(item.diaSemana) === label
          ? total + toNumber(item.totalAgendamentos)
          : total,
      0,
    ),
  );
}

export function dashboardErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return tr("x.nao_foi_possivel_conectar_ao_servidor_3");
    }
    const status = error.response.status;
    const data = error.response.data as { message?: string; erro?: string; error?: string } | string;
    const msg =
      typeof data === 'string' ? data : data?.message || data?.erro || data?.error;
    if (status === 401) return tr("x.sessao_expirada_faca_login_novamente");
    if (status === 403) return tr("x.voce_nao_tem_permissao_para_visualizar");
    if (status === 404) return tr("x.nao_foi_possivel_localizar_os_dados");
    if (msg && msg.length < 240) return msg;
  }
  return fallback;
}

/**
 * Rotas unificadas de dashboard (NF-03). O backend confere a propriedade (professor só vê o
 * próprio id) e registra a auditoria quando a gestão vê o dashboard de outra pessoa.
 * Nenhuma resposta é registrada no console: os dados são de uso dos alunos e professores.
 */
export async function getTeacherDashboard(professorId: number, dias: number) {
  const { data } = await api.get<TeacherDashboardResponse>(`api/dashboard/professor/${professorId}`, {
    params: { dias: dias || 30, _: Date.now() },
  });
  return data;
}

export async function getSecretaryDashboard(dias: number) {
  const { data } = await api.get<SecretaryDashboardResponse>('api/dashboard/geral', {
    params: { dias: dias || 30, _: Date.now() },
  });
  return data;
}

/** Dashboard do portal de um aluno, visto pela gestão (somente leitura). */
export async function getAlunoDashboard(alunoId: number, de: string, ate: string) {
  const { data } = await api.get<DashboardAluno>(`api/dashboard/aluno/${alunoId}`, {
    params: { de, ate, _: Date.now() },
  });
  return data;
}

export function mapTeacherDashboard(data: TeacherDashboardResponse): TeacherDashboardView {
  const kpisData = data.kpisProfessorDTO;
  const dias = data.agendamentosPorDiasDTO || [];
  const especialidades = data.aulasPorEspecialidadesDTO || [];

  const top = [...especialidades]
    .map((item) => ({
      name: item.especialidade || '-',
      percent: toNumber(item.percentualAulas),
    }))
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 3);

  const hasData =
    dias.length > 0 ||
    especialidades.length > 0 ||
    Boolean(
      kpisData &&
        (kpisData.qtdTotalSessoesRealizadas != null ||
          kpisData.qtdAlunosAtendidos != null ||
          kpisData.diaSemanaComMaiorAtendimento ||
          kpisData.especialidadeMaisRequisitada),
    );

  const view = {
    kpis: {
      sessoes: String(kpisData?.qtdTotalSessoesRealizadas ?? '0'),
      alunos: String(kpisData?.qtdAlunosAtendidos ?? '0'),
      diaMaior:
        weekdayToLongPt(kpisData?.diaSemanaComMaiorAtendimento) ||
        kpisData?.diaSemanaComMaiorAtendimento ||
        '-',
      especialidade: kpisData?.especialidadeMaisRequisitada || '-',
    },
    weekly: weeklySeries(dias),
    top,
    hasData,
  };
  return view;
}

export function mapSecretaryDashboard(data: SecretaryDashboardResponse): SecretaryDashboardView {
  const dias = data.agendamentosPorDias || [];
  const profs = data.qtdSessoesPorProfessor || [];
  const qtdAlunos = toNumber(data.qtdDeAlunosAtendidos);
  const hasData = dias.length > 0 || profs.length > 0 || qtdAlunos > 0;

  if (!hasData) {
    const emptyView = {
      kpis: { sessoes: '', alunos: '', diaMaior: '', professorMaior: '' },
      weekly: WEEKDAY_SHORT_LABELS.map(() => 0),
      pie: [],
      hasData: false,
    };
    return emptyView;
  }

  const total = profs.reduce((sum, p) => sum + toNumber(p.totalAgendamentosPorProfessor), 0);

  const pie = [...profs]
    .map((p) => {
      const value = toNumber(p.totalAgendamentosPorProfessor);
      const view = {
        name: p.nomeProfessor || '-',
        value,
        percent: total ? (value / total) * 100 : 0,
      };
      return view;
    })
    .sort((a, b) => b.value - a.value);

  const diaMaiorRaw =
    dias.length > 0
      ? dias.reduce((a, b) =>
          toNumber(a.totalAgendamentos) > toNumber(b.totalAgendamentos) ? a : b,
        dias[0]).diaSemana
      : '';

  const professorMaior = pie[0]?.name && pie[0].name !== '-' ? pie[0].name : '';

  const view = {
    kpis: {
      sessoes: total ? String(total) : '',
      alunos: qtdAlunos ? String(qtdAlunos) : '',
      diaMaior: weekdayToLongPt(diaMaiorRaw),
      professorMaior,
    },
    weekly: weeklySeries(dias),
    pie,
    hasData: true,
  };
  return view;
}

/** Dashboard da base de evidências (NF-02): GET /api/dashboard/etl. */
export interface DashboardEtl {
  kpis: {
    estudos: number;
    referencias: number;
    pctResumo: number | null;
    pctRandomizado: number | null;
    atualizadoEm: string | null;
    snapshot: string | null;
    cargaId: number | null;
  } | null;
  grupos: { grupo: string; rotulo: string; estudos: number }[];
  anos: { ano: number; estudos: number }[];
}

export async function getEtlDashboard(): Promise<DashboardEtl> {
  const { data } = await api.get<DashboardEtl>('api/dashboard/etl');
  return { kpis: data?.kpis ?? null, grupos: data?.grupos ?? [], anos: data?.anos ?? [] };
}

/** Tendências do período: GET /api/dashboard/tendencias. */
export interface Tendencias {
  professorId: number | null;
  dias: number;
  especialidadeMaisProcurada: string | null;
  porEspecialidade: { especialidade: string; quantidade: number; percentual: number }[];
  agrupamento: 'DIA' | 'SEMANA' | 'MES';
  linhaDoTempo: { inicio: string; quantidade: number }[];
  totalAgendamentos: number;
}

export async function getTendencias(dias: number, professorId?: number | null): Promise<Tendencias> {
  const params: Record<string, number> = { dias };
  if (professorId) params.professorId = professorId;
  const { data } = await api.get<Tendencias>('api/dashboard/tendencias', { params });
  return {
    ...data,
    porEspecialidade: data?.porEspecialidade ?? [],
    linhaDoTempo: data?.linhaDoTempo ?? [],
  };
}
