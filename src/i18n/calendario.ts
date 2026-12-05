import { LocaleConfig } from "react-native-calendars";
import i18n, { localeAtual } from "./index";

function capitalizar(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/\.$/, "");
}

/** Nomes de meses e dias do calendário no idioma atual (via Intl). */
function aplicar(): void {
  const loc = localeAtual();
  const meses = Array.from({ length: 12 }, (_, m) => new Date(2024, m, 1));
  const dias = Array.from({ length: 7 }, (_, d) => new Date(2024, 0, 7 + d)); // 07/01/2024 é domingo
  LocaleConfig.locales[loc] = {
    monthNames: meses.map((d) => capitalizar(d.toLocaleDateString(loc, { month: "long" }))),
    monthNamesShort: meses.map((d) => capitalizar(d.toLocaleDateString(loc, { month: "short" }))),
    dayNames: dias.map((d) => capitalizar(d.toLocaleDateString(loc, { weekday: "long" }))),
    dayNamesShort: dias.map((d) => capitalizar(d.toLocaleDateString(loc, { weekday: "short" }))),
    today: String(i18n.t("x.hoje")),
  };
  LocaleConfig.defaultLocale = loc;
}

aplicar();
i18n.on("languageChanged", aplicar);
i18n.on("initialized", aplicar);
