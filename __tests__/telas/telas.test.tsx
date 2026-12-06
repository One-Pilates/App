/**
 * Teste de fumaça: cada tela abre sem quebrar, com a API e a navegação simuladas.
 */
import React from "react";
import { act, render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

jest.mock("@/services/api", () => {
  const resposta = () => Promise.resolve({ data: [] });
  const api = {
    get: jest.fn(resposta),
    post: jest.fn(resposta),
    put: jest.fn(resposta),
    patch: jest.fn(resposta),
    delete: jest.fn(resposta),
    defaults: { baseURL: "http://servidor:8080" },
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
  };
  return { __esModule: true, default: api, api, urlApi: (c: string) => `http://servidor:8080/${c}`, normalizeToken: (t: string) => t };
});

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true, navigate: jest.fn(), setParams: jest.fn() };
jest.mock("expo-router", () => {
  const R = require("react");
  const Passa = ({ children }: any) => R.createElement(R.Fragment, null, children ?? null);
  const comScreen = Object.assign(Passa, { Screen: () => null });
  return {
    useRouter: () => mockRouter,
    router: mockRouter,
    useLocalSearchParams: () => ({ id: "1", tipo: "aluno", role: "professor" }),
    useGlobalSearchParams: () => ({}),
    useSegments: () => [],
    usePathname: () => "/",
    useFocusEffect: (cb: () => void) =>
      R.useEffect(() => {
        cb();
        cb(); // volta para a tela
      }, []),
    useNavigation: () => ({ setOptions: jest.fn(), addListener: () => () => {}, getParent: () => ({ setOptions: jest.fn() }) }),
    Redirect: () => null,
    Link: Passa,
    Stack: comScreen,
    Tabs: comScreen,
    Slot: Passa,
  };
});

const mockUsuario = {
  id: 1,
  nome: "Ana Souza",
  email: "ana@exemplo.com",
  role: "SECRETARIA",
  cargo: "Secretária",
  cpf: null,
  telefone: null,
  dataNascimento: null,
  endereco: null,
  especialidades: [],
  foto: null,
  observacoes: null,
  notificacaoAtiva: true,
  primeiroAcesso: false,
  status: true,
};
jest.mock("@/contexts/AuthContext", () => ({
  ...jest.requireActual("@/contexts/AuthContext"),
  useAuth: () => ({
    signed: true,
    user: mockUsuario,
    loading: false,
    setUser: jest.fn(),
    updateUser: jest.fn(),
    login: jest.fn(() => Promise.resolve({ success: true })),
    logout: jest.fn(),
  }),
}));
jest.mock("@/contexts/NotificacoesContext", () => ({
  ...jest.requireActual("@/contexts/NotificacoesContext"),
  useNotificacoesApp: () => ({
    itens: [{ id: 1, tipo: "AULA_AGENDADA", titulo: "Aula", mensagem: "Amanhã", lida: false, criadaEm: "2026-12-05T10:00:00" }],
    naoLidas: 1,
    carregando: false,
    recarregar: jest.fn(() => Promise.resolve()),
    marcarComoLida: jest.fn(() => Promise.resolve()),
    marcarTodasComoLidas: jest.fn(() => Promise.resolve()),
    rotaDaTela: "/(aluno)/notificacoes",
  }),
}));

jest.mock("expo-audio", () => ({
  useAudioRecorder: () => ({ prepareToRecordAsync: jest.fn(), record: jest.fn(), stop: jest.fn(), uri: null }),
  AudioModule: { requestRecordingPermissionsAsync: jest.fn(() => Promise.resolve({ granted: false })) },
  RecordingPresets: { HIGH_QUALITY: {} },
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
}));

const { ThemeProvider } = require("@/contexts/ThemeContext");

const metricas = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

const TELAS: Record<string, () => any> = {
  "aluno/agenda": () => require("../../app/(aluno)/agenda"),
  "aluno/detalhes": () => require("../../app/(aluno)/agenda/detalhes/[id]"),
  "aluno/solicitar": () => require("../../app/(aluno)/agenda/solicitar"),
  "aluno/creditos": () => require("../../app/(aluno)/creditos"),
  "aluno/historico": () => require("../../app/(aluno)/historico"),
  "aluno/inicio": () => require("../../app/(aluno)/inicio"),
  "aluno/mais": () => require("../../app/(aluno)/mais"),
  "aluno/notificacoes": () => require("../../app/(aluno)/notificacoes"),
  "aluno/perfil": () => require("../../app/(aluno)/perfil"),
  "public/codigo": () => require("../../app/(public)/codigo-verificacao"),
  "public/esqueci": () => require("../../app/(public)/esqueci-senha"),
  "public/login": () => require("../../app/(public)/login"),
  "public/nova-senha": () => require("../../app/(public)/nova-senha"),
  "public/redefinir": () => require("../../app/(public)/redefinir-senha"),
  "secretaria/agenda": () => require("../../app/(secretary)/agenda"),
  "secretaria/agendamento-criar": () => require("../../app/(secretary)/agendamento/criar"),
  "secretaria/agendamento": () => require("../../app/(secretary)/agendamento/index"),
  "secretaria/aluno-cadastrar": () => require("../../app/(secretary)/aluno/cadastrar"),
  "secretaria/aluno-editar": () => require("../../app/(secretary)/aluno/editar/[id]"),
  "secretaria/alunos": () => require("../../app/(secretary)/alunos"),
  "secretaria/colaborador": () => require("../../app/(secretary)/colaborador/cadastrar/[role]"),
  "secretaria/colaboradores": () => require("../../app/(secretary)/colaboradores"),
  "secretaria/dashboard": () => require("../../app/(secretary)/dashboard"),
  "secretaria/mais": () => require("../../app/(secretary)/mais"),
  "secretaria/notificacoes": () => require("../../app/(secretary)/notificacoes"),
  "secretaria/perfil": () => require("../../app/(secretary)/perfil"),
  "secretaria/perfilView": () => require("../../app/(secretary)/perfilView/[tipo]/[id]"),
  "secretaria/professor": () => require("../../app/(secretary)/professor"),
  "secretaria/secretaria": () => require("../../app/(secretary)/secretaria"),
  "secretaria/studio": () => require("../../app/(secretary)/studio"),
  "professor/agenda": () => require("../../app/(teacher)/agenda"),
  "professor/dashboard": () => require("../../app/(teacher)/dashboard"),
  "professor/notificacoes": () => require("../../app/(teacher)/notificacoes"),
  "professor/perfil": () => require("../../app/(teacher)/perfil"),
  index: () => require("../../app/index"),
};


/** Puxa para atualizar em toda lista da tela (onRefresh). */
async function puxarParaAtualizar(raiz: any) {
  const visitados = new Set<any>();
  const fila = [raiz];
  while (fila.length) {
    const no = fila.shift();
    if (!no || visitados.has(no)) continue;
    visitados.add(no);
    if (typeof no.props?.onRefresh === "function") {
      await act(async () => {
        no.props.onRefresh();
      });
    }
    for (const filho of no.children ?? []) if (typeof filho === "object") fila.push(filho);
  }
}

describe.each(Object.keys(TELAS))("tela %s", (nome) => {
  it("abre sem erro", async () => {
    const Tela = TELAS[nome]().default;
    const tela = await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <ThemeProvider>
          <Tela />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    await puxarParaAtualizar(tela.container);
    expect(tela.container).toBeTruthy();
    await tela.unmount();
  });
});

const conflito = {
  id: 5,
  agendamentoId: 9,
  professorAusenteId: 2,
  professorAusente: "Bia",
  dataHoraAula: "2026-12-08T09:00:00",
  descricaoAula: "Pilates",
  prazo: "2026-12-07T09:00:00",
  status: "PENDENTE",
};
const agendamento = {
  id: 9,
  dataHora: "2026-12-08T09:00:00",
  especialidade: "Pilates",
  especialidadeId: 1,
  professorNome: "Bia",
  professorId: 2,
  salaNome: "Sala 1",
  salaId: 1,
  alunos: [{ id: 3, nome: "Carlos Lima", observacao: "dor lombar", alunoComLimitacoesFisicas: true }],
  conflitoAusencia: conflito,
};
const fn = () => jest.fn();

const COMPONENTES: Record<string, () => React.ReactElement> = {
  AssistenteIASheet: () => {
    const C = require("@/components/agenda/AssistenteIASheet").default;
    return <C visible onFechar={fn()} onAlterado={fn()} />;
  },
  CollaboratorForm: () => {
    const C = require("@/components/CollaboratorForm").default;
    return <C role="secretaria" />;
  },
  StudentFormEditar: () => {
    const C = require("@/components/StudentForm").default;
    return <C alunoId="3" />;
  },
  AulaForm: () => {
    const C = require("@/components/AulaForm").default;
    return <C dataInicial="2026-12-08" horarioInicial="09:00" />;
  },
  AnexosDiagnostico: () => {
    const C = require("@/components/saude/AnexosDiagnostico").default;
    return <C alunoId={3} diagnosticoId={1} />;
  },
  AulaSheet: () => {
    const C = require("@/components/agenda/AulaSheet").default;
    return <C visible agendamento={agendamento} podeEditar onFechar={fn()} onEditar={fn()} onAlterado={fn()} />;
  },
  AulaEditSheet: () => {
    const C = require("@/components/agenda/AulaEditSheet").default;
    return <C visible agendamento={agendamento} onFechar={fn()} onSalvo={fn()} />;
  },
  DefinirAusenciaSheet: () => {
    const C = require("@/components/agenda/DefinirAusenciaSheet").default;
    return <C visible professores={[{ id: 2, nome: "Bia" }]} onFechar={fn()} onCriada={fn()} />;
  },
  EvidenciasSheet: () => {
    const C = require("@/components/evidencias/EvidenciasSheet").default;
    return <C visible alunoId={3} nomeAluno="Carlos" observacao="dor lombar" especialidadeId={1} onFechar={fn()} />;
  },
  SaudeAlunoSecao: () => {
    const C = require("@/components/saude/SaudeAlunoSecao").default;
    return <C alunoId={3} podeVerEvidencias />;
  },
  CreditosAlunoSecao: () => {
    const C = require("@/components/creditos/CreditosAlunoSecao").default;
    return <C alunoId={3} />;
  },
  SolicitacoesSheet: () => {
    const C = require("@/components/agenda/SolicitacoesSheet").default;
    const pedido = { id: 1, status: "PENDENTE", alunoNome: "Carlos", especialidade: "Pilates", dataHora: "2026-12-08T09:00:00" };
    return <C visible pedidos={[pedido]} onFechar={fn()} onAlterado={fn()} />;
  },
  DiagnosticoFormSheet: () => {
    const C = require("@/components/saude/DiagnosticoFormSheet").default;
    return <C visible alunoId={3} editando={{ id: 1, alunoId: 3, condicao: "Hérnia", regiaoCorporal: "COLUNA_LOMBAR" }} onFechar={fn()} onSalvo={fn()} />;
  },
  PainelEvidencias: () => {
    const C = require("@/components/dashboard/PainelEvidencias").default;
    return <C />;
  },
  GlobalAlertModal: () => {
    const C = require("@/components/GlobalAlertModal").default;
    return <C />;
  },
  AvatarFoto: () => {
    const C = require("@/components/AvatarFoto").default;
    return <C nome="Ana Souza" foto="imagens/a.jpg" enviar={fn()} remover={fn()} onAlterada={fn()} />;
  },
  AlertaAusencia: () => {
    const C = require("@/components/agenda/AlertaAusencia").default;
    return <C conflito={conflito} podeGerenciar onResolvido={fn()} />;
  },
};

describe.each(Object.keys(COMPONENTES))("componente %s", (nome) => {
  it("abre sem erro", async () => {
    const tela = await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <ThemeProvider>{COMPONENTES[nome]()}</ThemeProvider>
      </SafeAreaProvider>,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    if (nome === "GlobalAlertModal") {
      const { triggerAlert } = require("@/utils/alertManager");
      await act(async () => triggerAlert({ title: "Erro", message: "x", type: "error", buttons: [{ text: "Ok" }, { text: "Cancelar", style: "cancel" }] }));
    }
    expect(tela.container).toBeTruthy();
    await tela.unmount();
  });
});
