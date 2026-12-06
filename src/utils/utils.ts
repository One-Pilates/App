import { idiomaAtual, localeAtual, tr } from "@/i18n";
import { Platform } from "react-native";

// Máscaras e validações compartilhadas (portadas do web Frontend/src/utils/utils.js).

export function formatarTelefone(telefone?: string | null): string {
  if (!telefone) return "";

  const digits = telefone.replace(/\D/g, "");

  if (digits.length === 0) return "";

  if (digits.length <= 2) return `(${digits}`;

  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;

  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function formatarCep(cep?: string | null): string {
  if (!cep) return "";

  const digits = cep.replace(/\D/g, "").slice(0, 8);

  if (digits.length > 5) return digits.replace(/^(\d{5})(\d)/, "$1-$2");

  return digits;
}

export function somenteDigitos(valor?: string | null): string {
  return (valor || "").replace(/\D/g, "");
}

// Converte um Date (local) para 'yyyy-mm-dd' sem passar por UTC (evita deslocar o dia por fuso).

export function dataParaIso(date: Date): string {
  const ano = date.getFullYear();

  const mes = String(date.getMonth() + 1).padStart(2, "0");

  const dia = String(date.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

// Converte 'yyyy-mm-dd' para um Date na meia-noite local (evita o off-by-one do parse UTC).

export function isoParaData(iso?: string | null): Date {
  if (!iso) return new Date();

  const [ano, mes, dia] = iso.split("-").map(Number);

  if (!ano || !mes || !dia) return new Date();

  return new Date(ano, mes - 1, dia);
}

// Converte 'yyyy-mm-ddTHH:mm:ss' (local, como a API devolve) para Date sem deslocar por fuso.

export function dataHoraParaData(dataHora?: string | null): Date {
  if (!dataHora) return new Date();

  const [dataParte, horaParte = "00:00:00"] = dataHora.split("T");

  const [ano, mes, dia] = dataParte.split("-").map(Number);

  const [hora, minuto] = horaParte.split(":").map(Number);

  if (!ano || !mes || !dia) return new Date();

  return new Date(ano, mes - 1, dia, hora || 0, minuto || 0);
}

// Extrai 'HH:mm' de um 'yyyy-mm-ddTHH:mm:ss' sem criar Date (não sofre com fuso).

export function horaDeDataHora(dataHora?: string | null): string {
  if (!dataHora) return "";

  return dataHora.substring(11, 16);
}

// Extrai 'yyyy-mm-dd' de um 'yyyy-mm-ddTHH:mm:ss'.

export function diaDeDataHora(dataHora?: string | null): string {
  if (!dataHora) return "";

  return dataHora.substring(0, 10);
}

// Soma horas a um 'HH:mm' respeitando o limite de 24h.

export function somarHoras(hora: string, horas: number): string {
  const [h, m] = hora.split(":").map(Number);

  const total = (h + horas) % 24;

  return `${String(total).padStart(2, "0")}:${String(m || 0).padStart(2, "0")}`;
}

function capitalizar(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1).replace(/\.$/, "");
}

/** Dia da semana curto no idioma atual (Seg, Mon, Lun...). */
export function nomeDiaSemanaCurto(date: Date): string {
  return capitalizar(date.toLocaleDateString(localeAtual(), { weekday: "short" }));
}

/** Nome do mês no idioma atual; em espanhol fica minúsculo, como na escrita do idioma. */
export function nomeMes(date: Date): string {
  const nome = date.toLocaleDateString(localeAtual(), { month: "long" });
  return idiomaAtual() === "es" ? nome : capitalizar(nome);
}

// Nome do dia da semana no formato que a API de ausências espera.

export function diaSemanaApi(date: Date): string {
  const map = [
    "DOMINGO",
    "SEGUNDA",
    "TERCA",
    "QUARTA",
    "QUINTA",
    "SEXTA",
    "SABADO",
  ];

  return map[date.getDay()];
}

export function ehFimDeSemana(date: Date): boolean {
  const d = date.getDay();

  return d === 0 || d === 6;
}

// Segunda-feira da semana da data informada (a agenda não exibe fins de semana).

export function inicioDaSemana(date: Date): Date {
  const base = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  const diaSemana = base.getDay();

  const deslocamento = diaSemana === 0 ? -6 : 1 - diaSemana;

  base.setDate(base.getDate() + deslocamento);

  return base;
}

export function adicionarDias(date: Date, dias: number): Date {
  const novo = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  novo.setDate(novo.getDate() + dias);

  return novo;
}

export function formatarDataExtensa(iso?: string | null): string {
  if (!iso) return "";

  const d = isoParaData(iso);

  return tr("x.data_extensa", { dia: nomeDiaSemanaCurto(d), d: String(d.getDate()).padStart(2, "0"), mes: nomeMes(d) });
}

export function formatarDataBr(iso?: string | null): string {
  if (!iso) return "";

  const [ano, mes, dia] = iso.substring(0, 10).split("-");

  if (!ano || !mes || !dia) return iso;

  return `${dia}/${mes}/${ano}`;
}

// Janela de funcionamento do studio (mesma do web: 07h às 22h).

export const HORA_INICIO = 7;

export const HORA_FIM = 22;

export function horariosDisponiveis(): string[] {
  const total = HORA_FIM - HORA_INICIO;

  return Array.from(
    { length: total },
    (_, i) => `${String(HORA_INICIO + i).padStart(2, "0")}:00`,
  );
}

export function validarEmail(email?: string | null): boolean {
  if (!email) return false;

  const partes = (email || "").split("@");
  if (partes.length !== 2) return false;
  const [usuario, dominio] = partes;
  const ponto = dominio.lastIndexOf(".");
  const semEspaco = (t: string) => t.length > 0 && !/\s/.test(t);
  return semEspaco(usuario) && semEspaco(dominio) && ponto > 0 && ponto < dominio.length - 1;
}

export function formatarCpf(cpf?: string | null): string {
  const digits = (cpf || "").replace(/\D/g, "").slice(0, 11);

  return digits

    .replace(/(\d{3})(\d)/, "$1.$2")

    .replace(/(\d{3})(\d)/, "$1.$2")

    .replace(/(\d{3})(\d{1,2})/, "$1-$2")

    .replace(/(-\d{2})\d+?$/, "$1");
}

export function validarCpf(cpf?: string | null): boolean {
  const digits = (cpf || "").replace(/\D/g, "");

  if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) return false;

  let soma = 0;

  for (let i = 1; i <= 9; i++) {
    soma += Number.parseInt(digits.substring(i - 1, i), 10) * (11 - i);
  }

  let resto = (soma * 10) % 11;

  if (resto === 10 || resto === 11) resto = 0;

  if (resto !== Number.parseInt(digits.substring(9, 10), 10)) return false;

  soma = 0;

  for (let i = 1; i <= 10; i++) {
    soma += Number.parseInt(digits.substring(i - 1, i), 10) * (12 - i);
  }

  resto = (soma * 10) % 11;

  if (resto === 10 || resto === 11) resto = 0;

  return resto === Number.parseInt(digits.substring(10, 11), 10);
}

const ESTADOS: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",

  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",

  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",

  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",

  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",

  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

export function getEstadoNome(uf?: string | null): string {
  if (!uf) return "";

  return ESTADOS[uf.toUpperCase()] || "";
}

export const especialidadeCores: Record<string, string> = {
  Pilates: "#ff6600",

  Fisioterapia: "#4CAF50",

  Osteopatia: "#2196F3",

  RPG: "#009688",

  Microfisioterapia: "#9C27B0",

  Shiatsu: "#673AB7",

  "Drenagem Linfática": "#03A9F4",

  Acupuntura: "#E91E63",
};

export function getColorForEspecialidade(nome?: string): {
  backgroundColor: string;
  textColor: string;
} {
  const backgroundColor = (nome && especialidadeCores[nome]) || "#3788d8";

  return { backgroundColor, textColor: "#fff" };
}

/**
 * Anexa um arquivo escolhido no aparelho ao FormData. No celular o React Native aceita o objeto
 * { uri, name, type }; no navegador (web) isso viraria o texto "[object Object]", então
 * é preciso baixar o arquivo como Blob.
 */
export async function anexarArquivo(
  formData: FormData,
  campo: string,
  arquivo: { uri: string; name: string; type: string },
): Promise<void> {
  if (Platform.OS === "web") {
    const resposta = await fetch(arquivo.uri);
    const blob = await resposta.blob();
    formData.append(campo, blob, arquivo.name);
    return;
  }
  formData.append(campo, arquivo as unknown as Blob);
}
