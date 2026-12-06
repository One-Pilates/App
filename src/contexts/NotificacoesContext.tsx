import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { router, type RelativePathString } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { notificacoesApi, type NotificacaoApi } from "@/services/notificacoes";
import { alunoApi } from "@/services/aluno";
import {
  agendarLembretes48h,
  configurarNotificacoes,
  mostrarAgora,
  obterTokenPush,
  pedirPermissao,
} from "@/utils/notificacoesNativas";

export const CHAVE_TOKEN_PUSH = "@onepilates_push_token";
const INTERVALO_MS = 30_000;
const INTERVALO_LEMBRETES_MS = 5 * 60_000;

interface NotificacoesData {
  itens: NotificacaoApi[];
  naoLidas: number;
  carregando: boolean;
  recarregar: () => Promise<void>;
  marcarComoLida: (id: number) => Promise<void>;
  marcarTodasComoLidas: () => Promise<void>;
  rotaDaTela: RelativePathString;
}

const NotificacoesContext = createContext<NotificacoesData>({
  itens: [],
  naoLidas: 0,
  carregando: false,
  recarregar: async () => undefined,
  marcarComoLida: async () => undefined,
  marcarTodasComoLidas: async () => undefined,
  rotaDaTela: "/(aluno)/notificacoes" as RelativePathString,
});

export function rotaNotificacoes(role?: string | null): RelativePathString {
  const r = (role || "").toUpperCase();
  if (r === "ALUNO") return "/(aluno)/notificacoes" as RelativePathString;
  if (r === "PROFESSOR") return "/(teacher)/notificacoes" as RelativePathString;
  return "/(secretary)/notificacoes" as RelativePathString;
}

function paraISODate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Mantém o sininho atualizado e transforma avisos novos em notificações nativas:
 * - com push remoto (app instalado), o servidor entrega mesmo com o app fechado;
 * - sem push (Expo Go), o app consulta a cada 30s e mostra a notificação no celular;
 * - aluno: lembretes de 48h ficam agendados no próprio aparelho e disparam com o app fechado.
 */
export function NotificacoesProvider({ children }: { children: ReactNode }) {
  const { user, signed } = useAuth();
  const [itens, setItens] = useState<NotificacaoApi[]>([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const [carregando, setCarregando] = useState(false);

  const usuarioChave = user ? `${(user.role || "").toUpperCase()}:${user.id}` : null;
  const ultimoIdVisto = useRef<number | null>(null);
  const pushAtivo = useRef(false);
  const lembretesLocais = useRef<Set<number>>(new Set());
  const ultimaAgendaLembretes = useRef(0);
  const ultimaContagem = useRef<number | null>(null);
  const role = (user?.role || "").toUpperCase();

  const chaveVisto = usuarioChave ? `@onepilates_notif_visto:${usuarioChave}` : null;

  const avisarNovas = useCallback(
    async (lista: NotificacaoApi[]) => {
      if (!chaveVisto || lista.length === 0) return;
      const maior = Math.max(...lista.map((n) => n.id));
      if (ultimoIdVisto.current === null) {
        const salvo = await AsyncStorage.getItem(chaveVisto);
        ultimoIdVisto.current = salvo ? Number(salvo) : maior; // primeiro uso: não dispara o histórico
      }
      const base = ultimoIdVisto.current ?? maior;
      const novas = lista.filter((n) => n.id > base && !n.lida).slice(0, 3);
      if (!pushAtivo.current) {
        for (const n of novas.reverse()) {
          // o lembrete de 48h já foi agendado no aparelho: não repete
          if (n.tipo === "CONFIRMAR_PRESENCA" && n.agendamentoId && lembretesLocais.current.has(n.agendamentoId)) {
            continue;
          }
          await mostrarAgora(n.titulo, n.mensagem, { notificacaoId: n.id, tipo: n.tipo, agendamentoId: n.agendamentoId });
        }
      }
      if (maior > base) {
        ultimoIdVisto.current = maior;
        await AsyncStorage.setItem(chaveVisto, String(maior));
      }
    },
    [chaveVisto],
  );

  const agendarLembretesAluno = useCallback(async (forcar = false) => {
    if (role !== "ALUNO") return;
    const agora = Date.now();
    if (!forcar && agora - ultimaAgendaLembretes.current < INTERVALO_LEMBRETES_MS) return;
    ultimaAgendaLembretes.current = agora;
    try {
      const hoje = new Date();
      const ate = new Date(hoje.getTime() + 60 * 24 * 60 * 60 * 1000);
      const aulas = await alunoApi.aulas(paraISODate(hoje), paraISODate(ate));
      const ids = await agendarLembretes48h(
        aulas.filter((a) => a.situacao === "AGENDADA" && !a.presencaConfirmada),
      );
      lembretesLocais.current = new Set(ids);
    } catch {
      // sem rede: tenta no próximo ciclo
    }
  }, [role]);

  const recarregar = useCallback(async () => {
    if (!signed || !user) return;
    setCarregando(true);
    try {
      const lista = await notificacoesApi.listar();
      setItens(lista);
      setNaoLidas(lista.filter((n) => !n.lida).length);
      await avisarNovas(lista);
    } catch {
      // mantém o que já estava na tela
    } finally {
      setCarregando(false);
    }
  }, [signed, user, avisarNovas]);

  /** Consulta leve: só baixa a lista quando o número muda. */
  const verificar = useCallback(async () => {
    if (!signed || !user) return;
    try {
      const n = await notificacoesApi.naoLidas();
      if (n !== ultimaContagem.current) {
        ultimaContagem.current = n;
        await recarregar();
      }
    } catch {
      // ignora: tenta de novo no próximo ciclo
    }
    void agendarLembretesAluno();
  }, [signed, user, recarregar, agendarLembretesAluno]);

  // login / troca de usuário
  useEffect(() => {
    ultimoIdVisto.current = null;
    ultimaContagem.current = null;
    pushAtivo.current = false;
    setItens([]);
    setNaoLidas(0);
    if (!signed || !user) return;

    let cancelado = false;
    void (async () => {
      configurarNotificacoes();
      const permitido = await pedirPermissao();
      if (permitido) {
        const token = await obterTokenPush();
        if (token && !cancelado) {
          try {
            await notificacoesApi.registrarDispositivo(token);
            await AsyncStorage.setItem(CHAVE_TOKEN_PUSH, token);
            pushAtivo.current = true;
          } catch {
            pushAtivo.current = false;
          }
        }
      }
      if (!cancelado) {
        await agendarLembretesAluno(true);
        await verificar();
      }
    })();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuarioChave, signed]);

  // consulta periódica com o app aberto e ao voltar para o app
  useEffect(() => {
    if (!signed || !user) return;
    const t = setInterval(verificar, INTERVALO_MS);
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void verificar();
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [signed, user, verificar]);

  // tocar na notificação abre a tela de notificações (ou a aula, para o aluno)
  useEffect(() => {
    if (Platform.OS === "web" || !signed) return;
    const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
      const dados = (resp.notification.request.content.data || {}) as {
        agendamentoId?: number | null;
        tipo?: string;
      };
      const gestao = role === "SECRETARIA" || role === "ADMINISTRADOR";
      if (role === "ALUNO" && dados.agendamentoId) {
        router.push({
          pathname: "/(aluno)/agenda/detalhes/[id]" as RelativePathString,
          params: { id: String(dados.agendamentoId) },
        });
      } else if (role === "ALUNO" && dados.tipo?.startsWith("SOLICITACAO_")) {
        router.push("/(aluno)/agenda" as RelativePathString);
      } else if (gestao && dados.tipo === "SOLICITACAO_AGENDAMENTO") {
        router.push({
          pathname: "/(secretary)/agenda" as RelativePathString,
          params: { solicitacoes: String(Date.now()) },
        });
      } else if (gestao && dados.agendamentoId
        && (dados.tipo === "SUBSTITUTO_NECESSARIO" || dados.tipo === "LEMBRETE_SUBSTITUTO")) {
        // aula sem professor: abre a aula na agenda, com os substitutos
        router.push({
          pathname: "/(secretary)/agenda" as RelativePathString,
          params: { abrirAula: String(dados.agendamentoId) },
        });
      } else {
        router.push(rotaNotificacoes(role));
      }
      void verificar();
    });
    return () => sub.remove();
  }, [signed, role, verificar]);

  const marcarComoLida = useCallback(async (id: number) => {
    setItens((atual) => atual.map((n) => (n.id === id ? { ...n, lida: true } : n)));
    setNaoLidas((n) => Math.max(0, n - 1));
    try {
      await notificacoesApi.marcarLida(id);
    } catch {
      // volta ao estado do servidor no próximo ciclo
    }
    ultimaContagem.current = null;
  }, []);

  const marcarTodasComoLidas = useCallback(async () => {
    setItens((atual) => atual.map((n) => ({ ...n, lida: true })));
    setNaoLidas(0);
    try {
      await notificacoesApi.marcarTodas();
    } catch {
      // idem
    }
    ultimaContagem.current = null;
  }, []);

  return (
    <NotificacoesContext.Provider
      value={{
        itens,
        naoLidas,
        carregando,
        recarregar,
        marcarComoLida,
        marcarTodasComoLidas,
        rotaDaTela: rotaNotificacoes(role),
      }}
    >
      {children}
    </NotificacoesContext.Provider>
  );
}

export function useNotificacoesApp() {
  return useContext(NotificacoesContext);
}
