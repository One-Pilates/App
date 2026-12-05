import { createElement } from "react";

/**
 * Campo de data nativo do navegador (<input type="date">). O DateTimePicker do React Native não
 * abre na web, então nas telas que rodam no navegador o campo usa o seletor do próprio browser.
 * O valor é sempre ISO (aaaa-mm-dd).
 */
export default function InputDataWeb({
  valor,
  onMudar,
  minimo,
  cor,
  rotulo,
}: {
  valor: string;
  onMudar: (iso: string) => void;
  minimo?: string;
  cor: string;
  rotulo: string;
}) {
  return createElement("input", {
    type: "date",
    value: valor,
    min: minimo || undefined,
    "aria-label": rotulo,
    onChange: (e: { target: { value: string } }) => {
      if (e.target.value) onMudar(e.target.value);
    },
    style: {
      flex: 1,
      minWidth: 0,
      border: "none",
      outline: "none",
      background: "transparent",
      color: cor,
      fontSize: 14.5,
      fontFamily: "inherit",
      padding: 0,
    },
  });
}
