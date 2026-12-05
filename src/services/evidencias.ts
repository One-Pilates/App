import axios from "axios";
import api from "./api";

import { tr } from "@/i18n";
/** Pesquisa na base de evidências (NF-01): até 5 estudos da PubMed e sugestões de exercícios. */

export type StatusPesquisaEvidencia = "OK" | "SEM_RESULTADOS" | "SEM_TERMO_CLINICO" | "URGENCIA";

export interface EstudoEvidencia {
  indice: number;
  tituloEstudo?: string | null;
  tituloArtigo?: string | null;
  tipoReferencia?: string | null;
  ano?: number | null;
  resumo?: string | null;
  link: string;
}

export interface SugestaoExercicio {
  nome: string;
  descricao?: string | null;
  cuidados?: string | null;
  /** Número (índice) do estudo que apoia a sugestão; nulo quando é sugestão geral da IA. */
  estudoApoio?: number | null;
}

export interface PesquisaEvidenciaResposta {
  status: StatusPesquisaEvidencia;
  mensagem?: string | null;
  termosUsados?: string | null;
  idade?: number | null;
  grupos?: string[] | null;
  aviso?: string | null;
  resumoIA?: string | null;
  estudos?: EstudoEvidencia[] | null;
  sugestoesExercicios?: SugestaoExercicio[] | null;
}

export interface PesquisaEvidenciaPedido {
  alunoId?: number | null;
  tema?: string | null;
  complemento?: string | null;
  grupos?: string[] | null;
  especialidadeId?: number | null;
  limite?: number;
}

function mensagemDoBackend(data: unknown): string {
  if (!data) return "";
  if (typeof data === "string") return data.trim();
  const d = data as { message?: string; erro?: string; error?: string };
  return String(d.message || d.erro || d.error || "").trim();
}

/** Lança Error com mensagem amigável; usa a mensagem do backend quando houver. */
export async function pesquisarEvidencias(
  pedido: PesquisaEvidenciaPedido,
  cliente = api,
): Promise<PesquisaEvidenciaResposta> {
  try {
    const { data } = await cliente.post<PesquisaEvidenciaResposta>("api/ia/evidencias", pedido, {
      timeout: 60000,
    });
    return data;
  } catch (err) {
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    const resposta = axios.isAxiosError(err) ? err.response : undefined;
    const erro = new Error(
      status === 403
        ? tr("x.voce_nao_tem_acesso_aos_dados")
        : mensagemDoBackend(resposta?.data) ||
            (resposta
              ? tr("x.nao_foi_possivel_pesquisar_a_base")
              : tr("x.nao_foi_possivel_falar_com_o")),
    ) as Error & { status?: number };
    erro.status = status;
    throw erro;
  }
}

/** Tom da faixa de status: informativo, alerta (urgência) ou sucesso. */
export function tomDoStatus(status: StatusPesquisaEvidencia | undefined): "ok" | "info" | "alerta" {
  if (status === "URGENCIA") return "alerta";
  if (status === "SEM_RESULTADOS" || status === "SEM_TERMO_CLINICO") return "info";
  return "ok";
}

export function tituloDoEstudo(estudo: EstudoEvidencia): string {
  return estudo.tituloArtigo || estudo.tituloEstudo || tr("x.estudo_sem_titulo");
}

/** Só links da PubMed ou do ClinicalTrials.gov são abertos (os mesmos que o backend aceita salvar). */
export function linkPermitido(link: string | null | undefined): boolean {
  return /^https:\/\/(pubmed\.ncbi\.nlm\.nih\.gov|clinicaltrials\.gov|www\.clinicaltrials\.gov)\//.test(
    link || "",
  );
}
