import i18n from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import pt from "./locales/pt";
import en from "./locales/en";
import es from "./locales/es";

export type Idioma = "pt" | "en" | "es";

export const IDIOMAS: { codigo: Idioma; nome: string; bandeira: string }[] = [
  { codigo: "pt", nome: "Português (Brasil)", bandeira: "🇧🇷" },
  { codigo: "en", nome: "English", bandeira: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" },
  { codigo: "es", nome: "Español", bandeira: "🇪🇸" },
];

/** Locale usado em datas e números (Intl). */
const LOCALES: Record<Idioma, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };

const CHAVE = "@onepilates_idioma";

function idiomaDoAparelho(): Idioma {
  try {
    const codigo = getLocales()[0]?.languageCode;
    if (codigo === "en" || codigo === "es") return codigo;
  } catch {
    // sem informação do aparelho: português
  }
  return "pt";
}

void i18n.use(initReactI18next).init({
  resources: { pt: { translation: pt }, en: { translation: en }, es: { translation: es } },
  lng: "pt",
  fallbackLng: "pt",
  interpolation: { escapeValue: false },
  returnNull: false,
});

/**
 * Escolha do idioma: a que a pessoa salvou; se nunca escolheu, o idioma do celular (só se for inglês ou
 * espanhol); senão, português, que é o padrão.
 */
export async function carregarIdioma(): Promise<void> {
  let salvo: string | null = null;
  try {
    salvo = await AsyncStorage.getItem(CHAVE);
  } catch {
    salvo = null;
  }
  const idioma = salvo === "pt" || salvo === "en" || salvo === "es" ? salvo : idiomaDoAparelho();
  if (idioma !== i18n.language) await i18n.changeLanguage(idioma);
}

export async function mudarIdioma(idioma: Idioma): Promise<void> {
  await i18n.changeLanguage(idioma);
  try {
    await AsyncStorage.setItem(CHAVE, idioma);
  } catch {
    // continua no idioma escolhido nesta sessão
  }
}

export function idiomaAtual(): Idioma {
  const l = (i18n.language || "pt").slice(0, 2);
  return l === "en" || l === "es" ? l : "pt";
}

export function localeAtual(): string {
  return LOCALES[idiomaAtual()];
}

/** Atalhos de formatação no idioma escolhido. */
export function formatarData(d: Date, opcoes: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(localeAtual(), opcoes).format(d);
}

export function formatarNumero(n: number, opcoes?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(localeAtual(), opcoes).format(n);
}

/** Tradução fora de hooks (o componente assina a troca com useIdioma). */
export function tr(chave: string, vars: Record<string, unknown> = {}): string {
  return String(i18n.t(chave, vars));
}

/** Faz o componente renderizar de novo quando o idioma muda. */
export function useIdioma(): string {
  return useTranslation().i18n.language;
}

export default i18n;
