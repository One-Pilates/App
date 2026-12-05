import api from "./api";
import type { EstudoEvidencia } from "./evidencias";

/**
 * Dados de saúde do aluno (sensíveis pela LGPD): diagnósticos estruturados e evidências salvas.
 * Nada daqui deve ir para o console.
 */

export type RegiaoCorporal =
  | "COLUNA_CERVICAL"
  | "COLUNA_TORACICA"
  | "COLUNA_LOMBAR"
  | "OMBRO"
  | "COTOVELO"
  | "PUNHO_MAO"
  | "QUADRIL"
  | "JOELHO"
  | "TORNOZELO_PE"
  | "OUTRA";

export type OrigemDiagnostico = "AUTODECLARADO" | "LAUDO_MEDICO" | "AVALIACAO_FISIOTERAPEUTICA";

export interface Diagnostico {
  id: number;
  alunoId: number;
  condicao: string;
  regiaoCorporal?: RegiaoCorporal | null;
  descricao?: string | null;
  origem?: OrigemDiagnostico | null;
  ativo?: boolean | null;
  dataRegistro?: string | null;
  dataAtualizacao?: string | null;
  registradoPor?: string | null;
}

export interface DiagnosticoDados {
  condicao: string;
  regiaoCorporal?: RegiaoCorporal | null;
  descricao?: string | null;
  origem?: OrigemDiagnostico | null;
  ativo?: boolean | null;
}

/** Exame ou laudo anexado a um diagnóstico. O arquivo só sai pelo endpoint autenticado. */
export interface AnexoDiagnostico {
  id: number;
  diagnosticoId: number;
  nome: string;
  tipo: string;
  tamanho: number;
  criadoEm?: string | null;
  criadoPor?: string | null;
}

export interface EvidenciaSalva {
  id: number;
  alunoId: number;
  titulo: string;
  link: string;
  tipoReferencia?: string | null;
  ano?: number | null;
  nota?: string | null;
  salvoPor?: string | null;
  salvoEm?: string | null;
}

export const saudeApi = {
  diagnosticos: (alunoId: number) =>
    api.get<Diagnostico[]>(`api/alunos/${alunoId}/diagnosticos`).then((r) => r.data),

  criarDiagnostico: (alunoId: number, dados: DiagnosticoDados) =>
    api.post<Diagnostico>(`api/alunos/${alunoId}/diagnosticos`, dados).then((r) => r.data),

  atualizarDiagnostico: (alunoId: number, id: number, dados: Partial<DiagnosticoDados>) =>
    api.patch<Diagnostico>(`api/alunos/${alunoId}/diagnosticos/${id}`, dados).then((r) => r.data),

  excluirDiagnostico: (alunoId: number, id: number) =>
    api.delete(`api/alunos/${alunoId}/diagnosticos/${id}`),

  anexos: (alunoId: number, diagnosticoId: number) =>
    api
      .get<AnexoDiagnostico[]>(`api/alunos/${alunoId}/diagnosticos/${diagnosticoId}/anexos`)
      .then((r) => r.data),

  enviarAnexo: (alunoId: number, diagnosticoId: number, formData: FormData) =>
    api
      .post<AnexoDiagnostico>(`api/alunos/${alunoId}/diagnosticos/${diagnosticoId}/anexos`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000,
      })
      .then((r) => r.data),

  excluirAnexo: (alunoId: number, diagnosticoId: number, anexoId: number) =>
    api.delete(`api/alunos/${alunoId}/diagnosticos/${diagnosticoId}/anexos/${anexoId}`),

  /** Caminho do arquivo (precisa do token no cabeçalho; nunca vai na URL). */
  caminhoArquivoAnexo: (alunoId: number, diagnosticoId: number, anexoId: number) =>
    `api/alunos/${alunoId}/diagnosticos/${diagnosticoId}/anexos/${anexoId}/arquivo`,

  evidencias: (alunoId: number) =>
    api.get<EvidenciaSalva[]>(`api/alunos/${alunoId}/evidencias`).then((r) => r.data),

  salvarEvidencia: (alunoId: number, estudo: EstudoEvidencia, nota?: string | null) =>
    api
      .post<EvidenciaSalva>(`api/alunos/${alunoId}/evidencias`, {
        titulo: estudo.tituloArtigo || estudo.tituloEstudo,
        link: estudo.link,
        tipoReferencia: estudo.tipoReferencia,
        ano: estudo.ano,
        nota: nota || null,
      })
      .then((r) => r.data),

  removerEvidencia: (alunoId: number, id: number) =>
    api.delete(`api/alunos/${alunoId}/evidencias/${id}`),
};

export const REGIOES_CORPORAIS: [RegiaoCorporal, string][] = [
  ["COLUNA_CERVICAL", "Coluna cervical"],
  ["COLUNA_TORACICA", "Coluna torácica"],
  ["COLUNA_LOMBAR", "Coluna lombar"],
  ["OMBRO", "Ombro"],
  ["COTOVELO", "Cotovelo"],
  ["PUNHO_MAO", "Punho e mão"],
  ["QUADRIL", "Quadril"],
  ["JOELHO", "Joelho"],
  ["TORNOZELO_PE", "Tornozelo e pé"],
  ["OUTRA", "Outra"],
];

export const ORIGENS_DIAGNOSTICO: [OrigemDiagnostico, string][] = [
  ["AUTODECLARADO", "Autodeclarado"],
  ["LAUDO_MEDICO", "Laudo médico"],
  ["AVALIACAO_FISIOTERAPEUTICA", "Avaliação fisioterapêutica"],
];

export function nomeRegiao(valor?: string | null): string {
  return REGIOES_CORPORAIS.find(([v]) => v === valor)?.[1] ?? "";
}

export function nomeOrigem(valor?: string | null): string {
  return ORIGENS_DIAGNOSTICO.find(([v]) => v === valor)?.[1] ?? "";
}

/** "05/12/2026" a partir de um LocalDateTime do backend; vazio se não der para ler. */
export function dataCurta(valor?: string | null): string {
  if (!valor) return "";
  const [data] = valor.split("T");
  const [ano, mes, dia] = data.split("-");
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : "";
}
