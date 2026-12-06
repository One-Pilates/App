/**
 * Funções de texto usadas para exibir as respostas da IA (Markdown/HTML simples).
 * Escritas sem expressões regulares com backtracking, para não travar com textos longos.
 */

/** Remove as tags HTML (<...>). Um "<" sem ">" depois fica como texto. */
export function removerTags(html: string): string {
  let saida = "";
  let i = 0;
  while (i < html.length) {
    const abre = html.indexOf("<", i);
    if (abre < 0) {
      saida += html.slice(i);
      break;
    }
    const fecha = html.indexOf(">", abre + 1);
    if (fecha < 0 || fecha === abre + 1) {
      saida += html.slice(i, abre + 1);
      i = abre + 1;
      continue;
    }
    saida += html.slice(i, abre);
    i = fecha + 1;
  }
  return saida;
}

/** Tira os espaços (só o caractere espaço) do começo e do fim de cada linha. */
export function aparaEspacosDasLinhas(texto: string): string {
  return texto
    .split("\n")
    .map((linha) => {
      let ini = 0;
      let fim = linha.length;
      while (ini < fim && linha[ini] === " ") ini++;
      while (fim > ini && linha[fim - 1] === " ") fim--;
      return linha.slice(ini, fim);
    })
    .join("\n");
}

/** Tira as barras do fim do texto ("http://x:8080//" vira "http://x:8080"). */
export function semBarrasFinais(texto: string): string {
  let fim = texto.length;
  while (fim > 0 && texto[fim - 1] === "/") fim--;
  return texto.slice(0, fim);
}

/** Linha separadora de tabela Markdown, como "| --- | :---: |" ou "---|---". */
export function ehSeparadorTabela(linha: string): boolean {
  let t = linha.trim();
  if (t.startsWith("|")) t = t.slice(1);
  if (t.endsWith("|")) t = t.slice(0, -1);
  if (!t) return false;
  return t.split("|").every((celula) => /^:?-{2,}:?$/.test(celula.trim()));
}

/** "### Título" ou uma linha só com "***Título***" viram <h3>Título</h3>; outras linhas voltam iguais. */
export function converterTitulos(texto: string): string {
  return texto
    .split("\n")
    .map((linha) => {
      const t = linha.trim();
      let n = 0;
      while (n < t.length && t[n] === "#") n++;
      if (n >= 1 && n <= 6 && (t[n] === " " || t[n] === "\t")) {
        const titulo = t.slice(n).trim();
        if (titulo) return `<h3>${titulo}</h3>`;
      }
      if (t.length > 6 && t.startsWith("***") && t.endsWith("***")) {
        const titulo = t.slice(3, -3);
        if (titulo && !titulo.includes("*")) return `<h3>${titulo}</h3>`;
      }
      return linha;
    })
    .join("\n");
}

/** Item de lista Markdown: "- a", "* a", "• a" (ul) ou "1. a", "2) a" (ol). */
export function itemDeLista(linha: string): { tipo: "ul" | "ol"; texto: string } | null {
  const t = linha.trimStart();
  const separado = (resto: string) => (resto[0] === " " || resto[0] === "\t") && resto.trim().length > 0;
  if ("-*•".includes(t[0] ?? "x") && t.length > 1 && separado(t.slice(1))) {
    return { tipo: "ul", texto: t.slice(1).trim() };
  }
  let n = 0;
  while (n < t.length && t[n] >= "0" && t[n] <= "9") n++;
  if (n > 0 && (t[n] === "." || t[n] === ")") && separado(t.slice(n + 1))) {
    return { tipo: "ol", texto: t.slice(n + 1).trim() };
  }
  return null;
}

const LINHA_ROTULO = /^<(strong|b)>([^<]{1,44})<\/\1>([\s\S]+)$/i;

/**
 * "<strong>Rótulo:</strong> valor" vira { rotulo (sem ":"), valor }. Exige os dois-pontos, dentro ou logo
 * depois do negrito; sem eles devolve null.
 */
export function linhaDeRotulo(linha: string): { rotulo: string; valor: string } | null {
  const m = LINHA_ROTULO.exec(linha);
  if (!m) return null;
  const dentro = m[2].trim();
  let resto = m[3].trimStart();
  const doisPontosDentro = dentro.endsWith(":");
  const doisPontosFora = resto.startsWith(":");
  if (!doisPontosDentro && !doisPontosFora) return null;
  if (doisPontosFora) resto = resto.slice(1);
  const rotulo = (doisPontosDentro ? dentro.slice(0, -1) : dentro).trim();
  if (!rotulo || rotulo.length > 42) return null;
  return { rotulo, valor: resto.trim() };
}

/** Indica se o texto tem alguma tag HTML. */
export function temTagHtml(texto: string): boolean {
  return /<\/?[a-z][^>]*>/i.test(texto);
}
