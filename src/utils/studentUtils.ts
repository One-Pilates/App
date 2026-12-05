// Funções puras do portal do aluno: formatação de datas, agrupamento de aulas e notificações.
// Sem dependências de React nem de rede.

import type { AulaAluno, PacoteAluno } from "@/services/aluno";
import i18n, { formatarData } from "@/i18n";

const t = (chave: string, vars: Record<string, unknown> = {}): string => String(i18n.t(chave, vars));

/** Orientação padrão antes da aula, no idioma escolhido. */
export function orientacaoPadrao(): string {
  return t("situacao.orientacao");
}
export const HORAS_CANCELAMENTO_SEM_PERDA = 24;
const HORAS_LEMBRETE = 48;
const DIAS_NOTIFICACAO_CANCELAMENTO = 14;
const DIAS_NOTIFICACAO_CONFIRMADA = 7;

type DataLike = string | number | Date;

const dois = (n: number) => String(n).padStart(2, "0");
const capitalizar = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
const semPonto = (texto: string) => texto.replace(/\./g, "");

/** "2026-11-12T09:00:00" (sem fuso, horário do estúdio) vira um Date local. */
export function parseDataHora(valor: DataLike): Date {
  return valor instanceof Date ? valor : new Date(valor);
}

export function formatarHora(valor: DataLike): string {
  const d = parseDataHora(valor);
  return `${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

/** "09h00", como nas notificações do protótipo. */
export function formatarHoraCurta(valor: DataLike): string {
  const d = parseDataHora(valor);
  return `${dois(d.getHours())}h${dois(d.getMinutes())}`;
}

/** "12 de novembro de 2026" / "November 12, 2026" / "12 de noviembre de 2026". */
export function formatarDataLonga(valor: DataLike): string {
  return formatarData(parseDataHora(valor), { day: "numeric", month: "long", year: "numeric" });
}

/** "qui., 12 de nov." / "Thu, Nov 12" / "jue, 12 nov". */
export function formatarDiaCurto(valor: DataLike): string {
  return semPonto(formatarData(parseDataHora(valor), { weekday: "short", day: "numeric", month: "short" }));
}

export function nomeDiaSemana(valor: DataLike): string {
  return formatarData(parseDataHora(valor), { weekday: "long" });
}

export function inicioDoDia(valor: DataLike): Date {
  const d = new Date(parseDataHora(valor));
  d.setHours(0, 0, 0, 0);
  return d;
}

export function somarDias(valor: DataLike, dias: number): Date {
  const d = new Date(parseDataHora(valor));
  d.setDate(d.getDate() + dias);
  return d;
}

/** Data local no formato que o backend espera nos filtros: "YYYY-MM-DD". */
export function paraISODate(valor: DataLike): string {
  const d = parseDataHora(valor);
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

/** "YYYY-MM-DD" para a data curta do idioma (DD/MM/AAAA, MM/DD/YYYY…). */
export function isoParaBr(iso: string): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  if (!ano || !mes || !dia) return iso;
  return formatarData(new Date(ano, mes - 1, dia), { day: "2-digit", month: "2-digit", year: "numeric" });
}

function diferencaEmDias(aula: DataLike, agora: DataLike): number {
  return Math.round((inicioDoDia(aula).getTime() - inicioDoDia(agora).getTime()) / 86400000);
}

/** "Hoje", "Amanhã" ou "qui, 12 de nov". */
export function rotuloDia(valor: DataLike, agora: DataLike = new Date()): string {
  const dif = diferencaEmDias(valor, agora);
  if (dif === 0) return t("comum.hoje");
  if (dif === 1) return t("comum.amanha");
  return capitalizar(formatarDiaCurto(valor));
}

/** "hoje", "amanhã" ou "quinta-feira", para frases ("sua aula é amanhã às 09h00"). */
export function diaEmFrase(valor: DataLike, agora: DataLike = new Date()): string {
  const dif = diferencaEmDias(valor, agora);
  if (dif === 0) return t("comum.hojeFrase");
  if (dif === 1) return t("comum.amanhaFrase");
  return nomeDiaSemana(valor);
}

export function iniciais(nome?: string | null): string {
  const partes = String(nome || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0][0].toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export function primeiroNome(nome?: string | null): string {
  return (
    String(nome || "")
      .trim()
      .split(/\s+/)[0] || ""
  );
}

export interface GrupoDia {
  chave: string;
  rotulo: string;
  aulas: AulaAluno[];
}

/** Agrupa aulas (já ordenadas) por dia, preservando a ordem recebida. */
export function agruparPorDia(aulas: AulaAluno[], agora: DataLike = new Date()): GrupoDia[] {
  const grupos: GrupoDia[] = [];
  const porChave = new Map<string, GrupoDia>();
  for (const aula of aulas) {
    const chave = paraISODate(aula.dataHora);
    let grupo = porChave.get(chave);
    if (!grupo) {
      grupo = { chave, rotulo: rotuloDia(aula.dataHora, agora), aulas: [] };
      porChave.set(chave, grupo);
      grupos.push(grupo);
    }
    grupo.aulas.push(aula);
  }
  return grupos;
}

export type TomSelo = "vermelho" | "cinza" | "verde" | "laranja";

/** Texto e tom do selo (badge) de uma aula. */
export function situacaoDaAula(aula: AulaAluno): { rotulo: string; tom: TomSelo } {
  if (aula.situacao === "CANCELADA") return { rotulo: t("situacao.cancelada"), tom: "vermelho" };
  if (aula.situacao === "REALIZADA") return { rotulo: t("situacao.realizada"), tom: "cinza" };
  if (aula.presencaConfirmada) return { rotulo: t("situacao.confirmada"), tom: "verde" };
  return { rotulo: t("situacao.agendada"), tom: "laranja" };
}

/** O que aconteceu com o pacote em uma aula cancelada pelo aluno. */
export function descricaoCancelamento(aula: AulaAluno): string {
  if (aula.aulaDevolvida) return t("situacao.devolvida");
  if (aula.foraDoPrazo) return t("situacao.foraDoPrazo", { h: HORAS_CANCELAMENTO_SEM_PERDA });
  return t("situacao.canceladaSimples");
}

/** Frase para a janela de confirmação de cancelamento. */
export function avisoDeCancelamento(aula: AulaAluno): string {
  return aula.cancelamentoSemPerda
    ? t("situacao.avisoSemPerda")
    : t("situacao.avisoComPerda", { h: HORAS_CANCELAMENTO_SEM_PERDA });
}

/** "5 aulas", "1 aula", "2 aulas além do pacote". */
export function textoSaldo(saldo: number): string {
  const n = Math.abs(saldo);
  const qtd = t(n === 1 ? "comum.aulaUma" : "comum.aulas", { count: n });
  return saldo < 0 ? t("comum.alemDoPacote", { qtd }) : qtd;
}

export function tempoRelativo(quando: DataLike, agora: DataLike = new Date()): string {
  const minutos = Math.round((parseDataHora(agora).getTime() - parseDataHora(quando).getTime()) / 60000);
  if (minutos < 1) return t("comum.agora");
  if (minutos < 60) return t("comum.haMin", { n: minutos });
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return t("comum.haHoras", { n: horas });
  const dias = Math.floor(horas / 24);
  return dias === 1 ? t("comum.ontem") : t("comum.haDias", { n: dias });
}

function tempoAte(quando: DataLike, agora: DataLike): string {
  const minutos = Math.round((parseDataHora(quando).getTime() - parseDataHora(agora).getTime()) / 60000);
  if (minutos < 60) return t("comum.emMin", { n: Math.max(minutos, 1) });
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return t("comum.emHoras", { n: horas });
  const dias = Math.floor(horas / 24);
  return dias === 1 ? t("comum.emUmDia") : t("comum.emDias", { n: dias });
}

export type TipoNotificacao = "lembrete" | "confirmada" | "cancelamento" | "pacote";

export interface NotificacaoAluno {
  id: string;
  tipo: TipoNotificacao;
  titulo: string;
  texto: string;
  meta: string;
  ordem: number;
  instante: number;
  agendamentoId: number | null;
}

/**
 * Notificações do aluno, calculadas a partir da agenda e do pacote (o backend ainda não guarda
 * notificações). Cada item tem um `id` estável, usado para lembrar o que já foi lido.
 */
export function derivarNotificacoes({
  aulas = [],
  pacotes = [],
  agora = new Date(),
}: {
  aulas?: AulaAluno[];
  pacotes?: PacoteAluno[];
  agora?: DataLike;
}): NotificacaoAluno[] {
  const itens: NotificacaoAluno[] = [];
  const agoraMs = parseDataHora(agora).getTime();

  for (const aula of aulas) {
    const quando = parseDataHora(aula.dataHora);
    const hora = formatarHoraCurta(aula.dataHora);

    if (aula.situacao === "AGENDADA") {
      const horasAte = (quando.getTime() - agoraMs) / 3600000;
      if (!aula.presencaConfirmada && horasAte <= HORAS_LEMBRETE) {
        itens.push({
          id: `lembrete-${aula.agendamentoId}`,
          tipo: "lembrete",
          titulo: t("notifLocal.lembreteTitulo"),
          texto: t("notifLocal.lembreteTexto", { esp: aula.especialidade, dia: diaEmFrase(aula.dataHora, agora), hora }),
          meta: t("notifLocal.aulaEm", { quando: tempoAte(quando, agora) }),
          ordem: 0,
          instante: quando.getTime(),
          agendamentoId: aula.agendamentoId,
        });
      } else if (aula.presencaConfirmada && horasAte <= DIAS_NOTIFICACAO_CONFIRMADA * 24) {
        itens.push({
          id: `confirmada-${aula.agendamentoId}`,
          tipo: "confirmada",
          titulo: t("notifLocal.confirmadaTitulo"),
          texto: t("notifLocal.confirmadaTexto", { esp: aula.especialidade, dia: diaEmFrase(aula.dataHora, agora), hora }),
          meta: t("notifLocal.aulaEm", { quando: tempoAte(quando, agora) }),
          ordem: 2,
          instante: quando.getTime(),
          agendamentoId: aula.agendamentoId,
        });
      }
    }

    if (aula.situacao === "CANCELADA" && aula.canceladoEm) {
      const canceladoEm = parseDataHora(aula.canceladoEm);
      const diasDesde = (agoraMs - canceladoEm.getTime()) / 86400000;
      if (diasDesde <= DIAS_NOTIFICACAO_CANCELAMENTO) {
        itens.push({
          id: `cancelamento-${aula.agendamentoId}-${canceladoEm.getTime()}`,
          tipo: "cancelamento",
          titulo: t("notifLocal.cancelTitulo"),
          texto: t("notifLocal.cancelTexto", {
            esp: aula.especialidade,
            dia: formatarDiaCurto(aula.dataHora),
            hora,
            extra: descricaoCancelamento(aula),
          }),
          meta: tempoRelativo(canceladoEm, agora),
          ordem: 3,
          instante: -canceladoEm.getTime(),
          agendamentoId: null,
        });
      }
    }
  }

  for (const pacote of pacotes) {
    if (pacote.saldo < 0) {
      itens.push({
        id: `pacote-${pacote.especialidadeId}-${pacote.saldo}`,
        tipo: "pacote",
        titulo: t("notifLocal.excedidoTitulo"),
        texto: t("notifLocal.excedidoTexto", { saldo: textoSaldo(pacote.saldo), esp: pacote.especialidade }),
        meta: t("notifLocal.saldoPacote"),
        ordem: 1,
        instante: 0,
        agendamentoId: null,
      });
    } else if (pacote.saldo > 0 && pacote.saldo <= 2) {
      itens.push({
        id: `pacote-${pacote.especialidadeId}-${pacote.saldo}`,
        tipo: "pacote",
        titulo: t("notifLocal.acabandoTitulo"),
        texto: t("notifLocal.acabandoTexto", { saldo: textoSaldo(pacote.saldo), esp: pacote.especialidade }),
        meta: t("notifLocal.saldoPacote"),
        ordem: 1,
        instante: 0,
        agendamentoId: null,
      });
    }
  }

  return itens.sort((a, b) => a.ordem - b.ordem || a.instante - b.instante);
}
