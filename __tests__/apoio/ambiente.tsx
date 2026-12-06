/**
 * Ambiente comum dos testes de tela: API falsa com dados de exemplo, navegação, usuário logado,
 * seletor de data, mockGaleria e alertas simulados. Importe este arquivo ANTES dos componentes.
 */
import React from "react";
import { Alert, Linking } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { mockDados } from "./dados";

type Metodo = "get" | "post" | "put" | "patch" | "delete";
type Resposta = unknown | ((url: string, corpo?: unknown, config?: any) => unknown);

/** Respostas trocadas no teste: [método, padrão da URL, resposta]. Ganham das respostas padrão. */
const trocas: [Metodo, RegExp, Resposta, boolean][] = [];

export function responder(metodo: Metodo, padrao: RegExp, resposta: Resposta) {
  trocas.unshift([metodo, padrao, resposta, false]);
}

/** A chamada falha com o status e o corpo dados (como o axios faz). */
export function falhar(metodo: Metodo, padrao: RegExp, status = 400, corpo: unknown = { erro: "Falhou no servidor" }) {
  trocas.unshift([metodo, padrao, { response: { status, data: corpo } }, true]);
}

function mockResolver(metodo: Metodo, url: string, corpo?: unknown, config?: any) {
  for (const [m, p, r, erro] of trocas) {
    if (m === metodo && p.test(url)) {
      if (erro) return Promise.reject(r);
      return Promise.resolve({ data: typeof r === "function" ? (r as any)(url, corpo, config) : r });
    }
  }
  if (metodo !== "get") return Promise.resolve({ data: mockDados.respostaEscrita(url, corpo) });
  return Promise.resolve({ data: mockDados.get(url, config) });
}

jest.mock("@/services/api", () => {
  const api: any = {
    defaults: { baseURL: "http://servidor:8080" },
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
  };
  for (const m of ["get", "delete"]) api[m] = jest.fn((url: string, config?: any) => mockResolver(m as Metodo, url, undefined, config));
  for (const m of ["post", "put", "patch"]) {
    api[m] = jest.fn((url: string, corpo?: unknown, config?: any) => mockResolver(m as Metodo, url, corpo, config));
  }
  api.request = jest.fn(() => Promise.resolve({ data: {} }));
  return {
    __esModule: true,
    default: api,
    api,
    urlApi: (c: string) => `http://servidor:8080/${c.replace(/^\/+/, "")}`,
    normalizeToken: (t: string) => t,
  };
});

const mockNavegacao = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  navigate: jest.fn(),
  setParams: jest.fn(),
  dismissAll: jest.fn(),
  canGoBack: () => true,
};
const mockParametros: Record<string, string> = {};

jest.mock("expo-router", () => {
  const R = require("react");
  const Passa = ({ children }: any) => R.createElement(R.Fragment, null, children ?? null);
  const comScreen = Object.assign(Passa, { Screen: () => null });
  const nav = {
    setOptions: jest.fn(),
    addListener: () => () => {},
    getParent: () => ({ setOptions: jest.fn() }),
  };
  return {
    useRouter: () => mockNavegacao,
    router: mockNavegacao,
    useLocalSearchParams: () => mockParametros,
    useGlobalSearchParams: () => mockParametros,
    useSegments: () => [],
    usePathname: () => "/",
    useFocusEffect: (cb: () => void) => R.useEffect(cb, []),
    useNavigation: () => nav,
    Redirect: () => null,
    Link: Passa,
    Stack: comScreen,
    Tabs: comScreen,
    Slot: Passa,
  };
});

const mockSessao = {
  user: { ...mockDados.usuario } as any,
  setUser: jest.fn(),
  updateUser: jest.fn(() => Promise.resolve()),
  login: jest.fn(() => Promise.resolve({ success: true, primeiroAcesso: false } as any)),
  logout: jest.fn(() => Promise.resolve()),
};

/** Troca o perfil do usuário logado (SECRETARIA, ADMINISTRADOR, PROFESSOR ou ALUNO). */
export function logarComo(role: string, extra: Record<string, unknown> = {}) {
  mockSessao.user = { ...mockDados.usuario, role, cargo: role, ...extra };
}

jest.mock("@/contexts/AuthContext", () => ({
  ...jest.requireActual("@/contexts/AuthContext"),
  useAuth: () => ({ signed: !!mockSessao.user, loading: false, ...mockSessao }),
}));

jest.mock("@/contexts/NotificacoesContext", () => ({
  ...jest.requireActual("@/contexts/NotificacoesContext"),
  useNotificacoesApp: () => ({
    itens: mockDados.notificacoes,
    naoLidas: 1,
    carregando: false,
    recarregar: jest.fn(() => Promise.resolve()),
    marcarComoLida: jest.fn(() => Promise.resolve()),
    marcarTodasComoLidas: jest.fn(() => Promise.resolve()),
    rotaDaTela: "/(aluno)/notificacoes",
  }),
}));

/** Microfone simulado: permissão e arquivo gravado (o teste pode trocar). */
const mockMicrofone = { permitido: false, uri: null as string | null, gravando: false };
jest.mock("expo-audio", () => ({
  useAudioRecorder: () => ({
    prepareToRecordAsync: jest.fn(() => Promise.resolve()),
    record: jest.fn(() => { mockMicrofone.gravando = true; }),
    stop: jest.fn(() => { mockMicrofone.gravando = false; return Promise.resolve(); }),
    get uri() { return mockMicrofone.uri; },
    get isRecording() { return mockMicrofone.gravando; },
  }),
  AudioModule: { requestRecordingPermissionsAsync: jest.fn(() => Promise.resolve({ granted: mockMicrofone.permitido })) },
  RecordingPresets: { HIGH_QUALITY: {} },
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
}));

/** Foto escolhida na mockGaleria/câmera (o teste pode trocar). */
const mockGaleria = {
  permitido: true,
  resultado: { canceled: false, assets: [{ uri: "file://foto.jpg", fileSize: 2000, mimeType: "image/jpeg", fileName: "foto.jpg" }] } as any,
};
jest.mock("expo-image-picker", () => ({
  MediaTypeOptions: { Images: "Images" },
  requestMediaLibraryPermissionsAsync: jest.fn(() => Promise.resolve({ granted: mockGaleria.permitido })),
  requestCameraPermissionsAsync: jest.fn(() => Promise.resolve({ granted: mockGaleria.permitido })),
  launchImageLibraryAsync: jest.fn(() => Promise.resolve(mockGaleria.resultado)),
  launchCameraAsync: jest.fn(() => Promise.resolve(mockGaleria.resultado)),
}));

jest.mock("expo-document-picker", () => ({
  getDocumentAsync: jest.fn(() =>
    Promise.resolve({ canceled: false, assets: [{ uri: "file://laudo.pdf", name: "laudo.pdf", mimeType: "application/pdf", size: 3000 }] }),
  ),
}));

jest.mock("expo-file-system", () => ({
  Paths: { cache: "cache" },
  File: Object.assign(
    function File(this: any, ...partes: string[]) {
      this.uri = partes.join("/");
    },
    { downloadFileAsync: jest.fn(() => Promise.resolve({ uri: "file://cache/anexo.pdf", delete: jest.fn() })) },
  ),
}));
jest.mock("expo-sharing", () => ({ shareAsync: jest.fn(() => Promise.resolve()), isAvailableAsync: jest.fn(() => Promise.resolve(true)) }));

/** Data que o seletor devolve; sem valor, o seletor escolhe uma data válida pelo contexto. */
const mockSeletorData: { data: Date | null } = { data: null };
jest.mock("@react-native-community/datetimepicker", () => {
  const R = require("react");
  const { Pressable, Text } = require("react-native");
  return function SeletorDataFalso(props: any) {
    const escolher = () => {
      let d = mockSeletorData.data;
      if (!d) {
        if (props.maximumDate && props.maximumDate.getTime() <= Date.now() + 1000) d = new Date(1990, 4, 10);
        else {
          d = new Date(props.minimumDate ?? Date.now());
          d.setDate(d.getDate() + 3);
          while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
        }
      }
      if (props.onValueChange) props.onValueChange({ type: "set" }, d);
      else props.onChange?.({ type: "set" }, d);
    };
    const cancelar = () => {
      if (props.onDismiss) props.onDismiss();
      else props.onChange?.({ type: "dismissed" }, undefined);
    };
    return R.createElement(
      R.Fragment,
      null,
      R.createElement(Pressable, { testID: "seletor-data", onPress: escolher }, R.createElement(Text, null, "escolher data")),
      R.createElement(Pressable, { testID: "seletor-data-cancelar", onPress: cancelar }, R.createElement(Text, null, "cancelar data")),
    );
  };
});

/** Alerta de confirmação: por padrão aperta o botão de confirmar (destrutivo ou o último). */
/** escolher: texto do botão a tocar no próximo alerta (senão, o destrutivo ou o último que não cancela). */
export const alertas = { confirmar: true, vistos: [] as string[], escolher: null as string | null };

const { ThemeProvider } = require("@/contexts/ThemeContext");
const metricas = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

beforeEach(() => {
  jest.spyOn(Linking, "openURL").mockImplementation(() => Promise.resolve());
  trocas.length = 0;
  alertas.confirmar = true;
  alertas.escolher = null;
  alertas.vistos = [];
  mockSeletorData.data = null;
  mockGaleria.permitido = true;
  mockMicrofone.permitido = false;
  mockMicrofone.uri = null;
  mockMicrofone.gravando = false;
  for (const k of Object.keys(mockParametros)) delete mockParametros[k];
  logarComo("SECRETARIA");
  Object.values(mockNavegacao).forEach((f) => typeof f === "function" && "mockClear" in f && (f as jest.Mock).mockClear());
  jest.spyOn(Alert, "alert").mockImplementation((titulo, mensagem, botoes) => {
    alertas.vistos.push(`${titulo} ${mensagem ?? ""}`);
    if (!alertas.confirmar || !botoes?.length) return;
    const escolhido = alertas.escolher ? botoes.find((b) => b.text === alertas.escolher) : undefined;
    const botao = escolhido ?? botoes.find((b) => b.style === "destructive") ?? botoes.filter((b) => b.style !== "cancel").at(-1);
    void botao?.onPress?.();
  });
  (globalThis as any).fetch = jest.fn(() =>
    Promise.resolve({
      json: () =>
        Promise.resolve({ logradouro: "Rua Antônio", bairro: "Perus", localidade: "São Paulo", uf: "SP", estado: "São Paulo" }),
      blob: () => Promise.resolve(new Blob(["x"])),
    }),
  );
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** Deixa as promessas pendentes terminarem. */
export async function esperar(vezes = 2) {
  for (let i = 0; i < vezes; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

export async function renderizar(elemento: React.ReactElement) {
  const r = await render(
    <SafeAreaProvider initialMetrics={metricas}>
      <ThemeProvider>{elemento}</ThemeProvider>
    </SafeAreaProvider>,
  );
  await esperar();
  return r;
}

/** Toca num elemento e espera a tela reagir. */
export async function tocar(alvo: any) {
  const { fireEvent } = require("@testing-library/react-native");
  await act(async () => {
    fireEvent.press(alvo);
  });
  await esperar();
}

export async function digitar(alvo: any, texto: string) {
  const { fireEvent } = require("@testing-library/react-native");
  await act(async () => {
    fireEvent.changeText(alvo, texto);
  });
  await esperar(1);
}

export { screen };
export const navegacao = mockNavegacao;
export const parametros = mockParametros;
export const sessao = mockSessao;
export const galeria = mockGaleria;
export const microfone = mockMicrofone;
export const seletorData = mockSeletorData;

const glifos: Record<string, number> = require("@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Feather.json");

/** Todos os ícones Feather com esse nome na tela (para tocar em botões só com ícone). */
export function icones(nome: string): any[] {
  const alvo = String.fromCodePoint(glifos[nome]);
  const achados: any[] = [];
  const visitar = (no: any) => {
    if (!no || typeof no !== "object") return;
    if (no.type === "Text" && (no.props?.children === alvo || (Array.isArray(no.props?.children) && no.props.children.includes(alvo)))) achados.push(no);
    for (const filho of no.children ?? []) visitar(filho);
  };
  visitar(screen.container);
  return achados;
}

export function icone(nome: string, indice = 0): any {
  const lista = icones(nome);
  if (!lista[indice]) throw new Error(`Ícone ${nome}[${indice}] não está na tela (${lista.length} encontrados)`);
  return lista[indice];
}

/** Toca no primeiro elemento com o texto, se ele estiver na tela. Devolve se tocou. */
export async function tocarSeHouver(texto: string | RegExp): Promise<boolean> {
  const lista = screen.queryAllByText(texto);
  if (!lista.length) return false;
  await tocar(lista[lista.length - 1]);
  return true;
}

/** Elementos nativos de um tipo (ex.: "TextInput") na tela, na ordem em que aparecem. */
export function nos(tipo: string): any[] {
  const achados: any[] = [];
  const visitar = (no: any) => {
    if (!no || typeof no !== "object") return;
    if (no.type === tipo) achados.push(no);
    for (const filho of no.children ?? []) visitar(filho);
  };
  visitar(screen.container);
  return achados;
}
