import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";

import { localeAtual, tr } from "@/i18n";
/**
 * Notificações nativas do celular (bandeja do sistema).
 * - Locais (agendadas no próprio aparelho): funcionam no Expo Go e no app instalado.
 * - Push remoto (o servidor manda mesmo com o app fechado): só em development build ou app instalado,
 *   porque o Expo Go não suporta push remoto desde o SDK 53.
 */

export const PREFIXO_LEMBRETE = "lembrete-48h-";
const ANTECEDENCIA_MS = 48 * 60 * 60 * 1000;
const suportado = Platform.OS === "android" || Platform.OS === "ios";

export const noExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let configurado = false;

export function configurarNotificacoes() {
  if (!suportado || configurado) return;
  configurado = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
  if (Platform.OS === "android") {
    Notifications.setNotificationChannelAsync("default", {
      name: "Avisos das aulas",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#E8590C",
    }).catch(() => undefined);
  }
}

export async function pedirPermissao(): Promise<boolean> {
  if (!suportado) return false;
  try {
    const atual = await Notifications.getPermissionsAsync();
    if (atual.granted) return true;
    if (!atual.canAskAgain) return false;
    const pedido = await Notifications.requestPermissionsAsync();
    return pedido.granted;
  } catch {
    return false;
  }
}

/** Token Expo Push; null no Expo Go, no emulador ou sem projectId do EAS. */
export async function obterTokenPush(): Promise<string | null> {
  if (!suportado || noExpoGo || !Device.isDevice) return null;
  const projectId =
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) return null;
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data ?? null;
  } catch {
    return null;
  }
}

/** Mostra uma notificação nativa agora (usado quando o app descobre um aviso novo no servidor). */
export async function mostrarAgora(titulo: string, corpo: string, dados: Record<string, unknown>) {
  if (!suportado) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title: titulo, body: corpo, data: dados, sound: "default" },
      trigger: null,
    });
  } catch {
    // sem permissão: o aviso continua no sininho
  }
}

export interface AulaParaLembrete {
  agendamentoId: number;
  dataHora: string;
  especialidade: string;
}

/**
 * Agenda no próprio celular o lembrete de 48h de cada aula ainda não confirmada.
 * Dispara mesmo com o app fechado. Refaz a lista inteira a cada chamada.
 * @return ids das aulas que ficaram com lembrete agendado
 */
export async function agendarLembretes48h(aulas: AulaParaLembrete[], agora = Date.now()): Promise<number[]> {
  if (!suportado) return [];
  try {
    const agendadas = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      agendadas
        .filter((n) => n.identifier.startsWith(PREFIXO_LEMBRETE))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
    const ids: number[] = [];
    for (const aula of aulas) {
      const quando = new Date(aula.dataHora).getTime() - ANTECEDENCIA_MS;
      if (!Number.isFinite(quando) || quando <= agora) continue;
      const hora = new Date(aula.dataHora).toLocaleString(localeAtual(), {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
      await Notifications.scheduleNotificationAsync({
        identifier: `${PREFIXO_LEMBRETE}${aula.agendamentoId}`,
        content: {
          title: tr("x.confirme_sua_presenca"),
          body:
            tr("x.sua_aula_de_e_em_confirme", { v0: aula.especialidade, v1: hora }) +
            tr("x.cancelamentos_feitos_com_pelo_menos_24"),
          data: { tipo: "CONFIRMAR_PRESENCA", agendamentoId: aula.agendamentoId },
          sound: "default",
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(quando) },
      });
      ids.push(aula.agendamentoId);
    }
    return ids;
  } catch {
    return [];
  }
}
