import { Platform } from "react-native";
import * as Calendar from "expo-calendar/legacy";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { adicionarAoCalendario, montarIcs, LEMBRETE_MINUTOS } from "@/utils/calendario";
import {
  agendarLembretes48h,
  configurarNotificacoes,
  mostrarAgora,
  obterTokenPush,
  pedirPermissao,
  PREFIXO_LEMBRETE,
} from "@/utils/notificacoesNativas";

jest.mock("expo-calendar/legacy", () => ({
  requestCalendarPermissionsAsync: jest.fn(),
  getDefaultCalendarAsync: jest.fn(() => Promise.resolve({ id: "padrao-ios" })),
  getCalendarsAsync: jest.fn(),
  createCalendarAsync: jest.fn(() => Promise.resolve("novo-cal")),
  createEventAsync: jest.fn(() => Promise.resolve("evento-1")),
  EntityTypes: { EVENT: "event" },
  CalendarAccessLevel: { OWNER: "owner", READ: "read" },
  SourceType: { LOCAL: "local" },
}));

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve("id")),
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: "date" },
}));

jest.mock("expo-device", () => ({ isDevice: true }));
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { executionEnvironment: "standalone", expoConfig: { extra: { eas: { projectId: "proj-123" } } } },
  ExecutionEnvironment: { StoreClient: "storeClient" },
}));

const cal = Calendar as unknown as Record<string, jest.Mock>;
const notif = Notifications as unknown as Record<string, jest.Mock>;
const osOriginal = Platform.OS;
const aula = { titulo: "Pilates, turma; manhã", inicio: "2026-12-07T09:00:00", duracaoMinutos: 50, local: "Sala 1", notas: "Trazer\ntoalha" };

afterEach(() => {
  (Platform as any).OS = osOriginal;
  jest.clearAllMocks();
});

describe("calendário", () => {
  it("monta o .ics com lembrete e escapa vírgula, ponto e vírgula e quebra de linha", () => {
    const inicio = new Date("2026-12-07T12:00:00Z");
    const ics = montarIcs(aula, inicio, new Date(inicio.getTime() + 50 * 60000));
    expect(ics).toContain("DTSTART:20261207T120000Z");
    expect(ics).toContain("DTEND:20261207T125000Z");
    expect(ics).toContain("SUMMARY:Pilates\\, turma\\; manhã");
    expect(ics).toContain("DESCRIPTION:Trazer\\ntoalha");
    expect(ics).toContain(`TRIGGER:-PT${LEMBRETE_MINUTOS}M`);
    expect(montarIcs({ titulo: "Aula", inicio: "" }, inicio, inicio)).not.toContain("LOCATION");
  });

  it("no iPhone grava no calendário padrão com alarme", async () => {
    (Platform as any).OS = "ios";
    cal.requestCalendarPermissionsAsync.mockResolvedValue({ status: "granted" });
    expect(await adicionarAoCalendario(aula)).toBe("adicionado");
    const [id, evento] = cal.createEventAsync.mock.calls[0];
    expect(id).toBe("padrao-ios");
    expect(evento.endDate.getTime() - evento.startDate.getTime()).toBe(50 * 60000);
    expect(evento.alarms).toEqual([{ relativeOffset: -LEMBRETE_MINUTOS }]);
  });

  it("no Android escolhe o calendário principal editável ou cria o OnePilates", async () => {
    (Platform as any).OS = "android";
    cal.requestCalendarPermissionsAsync.mockResolvedValue({ status: "granted" });
    cal.getCalendarsAsync.mockResolvedValueOnce([
      { id: "leitura", allowsModifications: false, accessLevel: "read", isPrimary: true },
      { id: "outro", allowsModifications: true, accessLevel: "owner" },
      { id: "principal", allowsModifications: true, accessLevel: "owner", isPrimary: true },
    ]);
    await adicionarAoCalendario({ titulo: "Aula", inicio: "2026-12-07T09:00:00" });
    expect(cal.createEventAsync.mock.calls[0][0]).toBe("principal");

    cal.getCalendarsAsync.mockResolvedValueOnce([]);
    await adicionarAoCalendario({ titulo: "Aula", inicio: "2026-12-07T09:00:00" });
    expect(cal.createCalendarAsync).toHaveBeenCalled();
    expect(cal.createEventAsync.mock.calls[1][0]).toBe("novo-cal");
  });

  it("sem permissão não grava nada", async () => {
    cal.requestCalendarPermissionsAsync.mockResolvedValue({ status: "denied" });
    expect(await adicionarAoCalendario(aula)).toBe("sem-permissao");
    expect(cal.createEventAsync).not.toHaveBeenCalled();
  });

  it("no navegador baixa o arquivo .ics", async () => {
    (Platform as any).OS = "web";
    jest.useFakeTimers();
    const link = { click: jest.fn(), remove: jest.fn(), href: "", download: "" };
    (globalThis as any).document = { createElement: jest.fn(() => link), body: { appendChild: jest.fn() } };
    const criar = jest.fn(() => "blob:aula");
    const revogar = jest.fn();
    (globalThis as any).URL.createObjectURL = criar;
    (globalThis as any).URL.revokeObjectURL = revogar;

    expect(await adicionarAoCalendario(aula)).toBe("baixado");
    expect(link.download).toBe("aula-onepilates.ics");
    expect(link.click).toHaveBeenCalled();
    jest.runAllTimers();
    expect(revogar).toHaveBeenCalledWith("blob:aula");
    jest.useRealTimers();
    delete (globalThis as any).document;
  });
});

describe("notificações nativas", () => {
  it("configura o aviso só uma vez", () => {
    configurarNotificacoes();
    configurarNotificacoes();
    expect(notif.setNotificationHandler).toHaveBeenCalledTimes(1);
  });

  it("pede permissão quando ainda pode perguntar", async () => {
    notif.getPermissionsAsync.mockResolvedValueOnce({ granted: true });
    expect(await pedirPermissao()).toBe(true);

    notif.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    expect(await pedirPermissao()).toBe(false);

    notif.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: true });
    notif.requestPermissionsAsync.mockResolvedValueOnce({ granted: true });
    expect(await pedirPermissao()).toBe(true);

    notif.getPermissionsAsync.mockRejectedValueOnce(new Error("falhou"));
    expect(await pedirPermissao()).toBe(false);
  });

  it("obtém o token de push com o projectId do EAS", async () => {
    notif.getExpoPushTokenAsync.mockResolvedValueOnce({ data: "ExponentPushToken[abc]" });
    expect(await obterTokenPush()).toBe("ExponentPushToken[abc]");
    expect(notif.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: "proj-123" });

    notif.getExpoPushTokenAsync.mockRejectedValueOnce(new Error("sem rede"));
    expect(await obterTokenPush()).toBeNull();

    const extra = (Constants as any).expoConfig;
    (Constants as any).expoConfig = {};
    expect(await obterTokenPush()).toBeNull();
    (Constants as any).expoConfig = extra;
  });

  it("mostra um aviso agora e ignora falta de permissão", async () => {
    await mostrarAgora("Aula cancelada", "Sua aula foi cancelada", { id: 1 });
    expect(notif.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({ trigger: null }));
    notif.scheduleNotificationAsync.mockRejectedValueOnce(new Error("negado"));
    await expect(mostrarAgora("x", "y", {})).resolves.toBeUndefined();
  });

  it("refaz os lembretes de 48h só para aulas futuras", async () => {
    const agora = new Date("2026-12-01T10:00:00Z").getTime();
    notif.getAllScheduledNotificationsAsync.mockResolvedValueOnce([
      { identifier: `${PREFIXO_LEMBRETE}5` },
      { identifier: "outro-aviso" },
    ]);
    const ids = await agendarLembretes48h(
      [
        { agendamentoId: 10, dataHora: "2026-12-05T10:00:00Z", especialidade: "Pilates" },
        { agendamentoId: 11, dataHora: "2026-12-02T10:00:00Z", especialidade: "RPG" }, // menos de 48h
        { agendamentoId: 12, dataHora: "data-invalida", especialidade: "RPG" },
      ],
      agora,
    );
    expect(ids).toEqual([10]);
    expect(notif.cancelScheduledNotificationAsync).toHaveBeenCalledWith(`${PREFIXO_LEMBRETE}5`);
    expect(notif.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith("outro-aviso");
    const agendado = notif.scheduleNotificationAsync.mock.calls[0][0];
    expect(agendado.identifier).toBe(`${PREFIXO_LEMBRETE}10`);
    expect(agendado.trigger.date.getTime()).toBe(new Date("2026-12-03T10:00:00Z").getTime());

    notif.getAllScheduledNotificationsAsync.mockRejectedValueOnce(new Error("falhou"));
    expect(await agendarLembretes48h([], agora)).toEqual([]);
  });
});
