import { Platform } from "react-native";
// A API "legacy" funciona no Expo Go e no app instalado; a nova (expo-calendar/next) só no app instalado.
import * as Calendar from "expo-calendar/legacy";

export interface EventoAula {
  titulo: string;
  /** "2026-12-07T09:00:00", horário do estúdio. */
  inicio: string;
  duracaoMinutos?: number;
  local?: string | null;
  notas?: string | null;
}

/** Minutos antes da aula em que o celular avisa. */
export const LEMBRETE_MINUTOS = 60;

export type ResultadoCalendario = "adicionado" | "baixado" | "sem-permissao";

/**
 * Coloca a aula na agenda do celular com lembrete. No navegador baixa um arquivo .ics, que abre no
 * Google Agenda, no Outlook ou no Calendário do computador.
 */
export async function adicionarAoCalendario(evento: EventoAula): Promise<ResultadoCalendario> {
  const inicio = new Date(evento.inicio);
  const fim = new Date(inicio.getTime() + (evento.duracaoMinutos ?? 60) * 60000);

  if (Platform.OS === "web") {
    baixarIcs(evento, inicio, fim);
    return "baixado";
  }

  const { status } = await Calendar.requestCalendarPermissionsAsync();
  if (status !== "granted") return "sem-permissao";

  const calendarioId = await calendarioParaGravar();
  await Calendar.createEventAsync(calendarioId, {
    title: evento.titulo,
    startDate: inicio,
    endDate: fim,
    location: evento.local ?? undefined,
    notes: evento.notas ?? undefined,
    alarms: [{ relativeOffset: -LEMBRETE_MINUTOS }],
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  return "adicionado";
}

/** iOS: o calendário padrão. Android: o principal da conta; se não houver, um calendário "OnePilates" no aparelho. */
async function calendarioParaGravar(): Promise<string> {
  if (Platform.OS === "ios") {
    const padrao = await Calendar.getDefaultCalendarAsync();
    return padrao.id;
  }
  const calendarios = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const editaveis = calendarios.filter(
    (c) => c.allowsModifications && c.accessLevel === Calendar.CalendarAccessLevel.OWNER,
  );
  const escolhido = editaveis.find((c) => c.isPrimary) ?? editaveis.find((c) => c.title === "OnePilates") ?? editaveis[0];
  if (escolhido) return escolhido.id;
  return Calendar.createCalendarAsync({
    title: "OnePilates",
    color: "#E8590C",
    entityType: Calendar.EntityTypes.EVENT,
    name: "onepilates",
    ownerAccount: "OnePilates",
    accessLevel: Calendar.CalendarAccessLevel.OWNER,
    source: { isLocalAccount: true, name: "OnePilates", type: Calendar.SourceType.LOCAL },
  });
}

function dataIcs(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function textoIcs(t: string) {
  return t
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/[,;]/g, (m) => "\\" + m);
}

/** Conteúdo .ics da aula (exportado para teste). */
export function montarIcs(evento: EventoAula, inicio: Date, fim: Date): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OnePilates//Agenda//PT",
    "BEGIN:VEVENT",
    `UID:${dataIcs(inicio)}-${Math.random().toString(36).slice(2)}@onepilates`,
    `DTSTAMP:${dataIcs(new Date())}`,
    `DTSTART:${dataIcs(inicio)}`,
    `DTEND:${dataIcs(fim)}`,
    `SUMMARY:${textoIcs(evento.titulo)}`,
    evento.local ? `LOCATION:${textoIcs(evento.local)}` : "",
    evento.notas ? `DESCRIPTION:${textoIcs(evento.notas)}` : "",
    "BEGIN:VALARM",
    `TRIGGER:-PT${LEMBRETE_MINUTOS}M`,
    "ACTION:DISPLAY",
    `DESCRIPTION:${textoIcs(evento.titulo)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}

function baixarIcs(evento: EventoAula, inicio: Date, fim: Date) {
  const blob = new Blob([montarIcs(evento, inicio, fim)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "aula-onepilates.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
