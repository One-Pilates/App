import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";

import { Calendar } from "react-native-calendars";
import "@/i18n/calendario";

import { useFocusEffect, useLocalSearchParams, useRouter, useNavigation } from "expo-router";

import { useAuth } from "@/contexts/AuthContext";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";

import { useAgenda } from "@/hooks/useAgenda";

import { useAgendaDias } from "@/hooks/useAgendaDias";

import WeekStrip from "@/components/agenda/WeekStrip";

import { AulaCard, AusenciaCard } from "@/components/agenda/AgendaCards";

import SelectSheet, { Opcao } from "@/components/agenda/SelectSheet";

import AulaSheet from "@/components/agenda/AulaSheet";

import AulaEditSheet from "@/components/agenda/AulaEditSheet";

import AusenciaSheet from "@/components/agenda/AusenciaSheet";

import DefinirAusenciaSheet from "@/components/agenda/DefinirAusenciaSheet";

import AssistenteIASheet from "@/components/agenda/AssistenteIASheet";

import UsuarioPickerSheet from "@/components/dashboard/UsuarioPickerSheet";

import { Agendamento, Ausencia, ConflitoAusencia } from "@/types/agenda";
import api from "@/services/api";
import { conflitosApi, dataHoraCurta } from "@/services/conflitos";
import { solicitacoesApi, type Solicitacao } from "@/services/solicitacoes";
import SolicitacoesSheet from "@/components/agenda/SolicitacoesSheet";
import { notify } from "@/utils/notify";

import { formatarDataExtensa, diaDeDataHora } from "@/utils/utils";

import { tr, useIdioma } from "@/i18n";

export default function AgendaSecretariaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const idioma = useIdioma();
  const styles = useMemo(() => getStyles(colors), [colors]);

  const params = useLocalSearchParams<{
    idProfessor?: string;
    idSala?: string;
    idAluno?: string;
    nomeAluno?: string;
    /** Abre direto esta aula (vindo de uma notificação). */
    abrirAula?: string;
    /** Abre a lista de pedidos de aula dos alunos (vindo de uma notificação). */
    solicitacoes?: string;
  }>();

  const {
    salas,

    professores,

    idSala,

    setIdSala,

    idProfessor,

    setIdProfessor,

    agendamentos,

    ausencias,

    loading,

    erro,

    recarregar,
  } = useAgenda({
    professorInicial: params.idProfessor,
    salaInicial: params.idSala,
  });

  const [mesAberto, setMesAberto] = useState(false);

  const [aulaSelecionada, setAulaSelecionada] = useState<Agendamento | null>(
    null,
  );

  const [editandoAula, setEditandoAula] = useState(false);

  const [ausenciaSelecionada, setAusenciaSelecionada] =
    useState<Ausencia | null>(null);

  const [definindoAusencia, setDefinindoAusencia] = useState(false);

  const [acoesAbertas, setAcoesAbertas] = useState(false);

  const [iaAberta, setIaAberta] = useState(false);

  const [filtroAberto, setFiltroAberto] = useState<
    "sala" | "professor" | "aluno" | null
  >(null);

  // Filtro por aluno: feito no app sobre as aulas carregadas (cada aula traz a lista de alunos).
  const [alunoFiltro, setAlunoFiltro] = useState<{ id: number; nome: string } | null>(null);
  // aulas sem professor por ausência, aguardando substituto
  const [pendencias, setPendencias] = useState<ConflitoAusencia[]>([]);
  const [pendenciasAbertas, setPendenciasAbertas] = useState(false);
  const [pedidos, setPedidos] = useState<Solicitacao[]>([]);
  const [pedidosAbertos, setPedidosAbertos] = useState(false);

  const agendamentosFiltrados = useMemo(
    () =>
      alunoFiltro
        ? agendamentos.filter((a) => a.alunos?.some((al) => al.id === alunoFiltro.id))
        : agendamentos,
    [agendamentos, alunoFiltro],
  );

  const navigation = useNavigation();

  const sheetAberto = Boolean(
    aulaSelecionada ||
    editandoAula ||
    ausenciaSelecionada ||
    definindoAusencia ||
    acoesAbertas ||
    filtroAberto ||
    iaAberta
  );

  useEffect(() => {
    const parent = navigation.getParent();
    if (sheetAberto) {
      parent?.setOptions({ tabBarStyle: { display: "none" } });
      navigation.setOptions({ tabBarStyle: { display: "none" } });
    } else {
      const defaultStyle = {
        backgroundColor: colors.tabBg,
        borderTopWidth: 1,
        borderTopColor: colors.tabBorder,
        // Mesma altura do _layout: soma a barra de navegação do Android, senão as abas ficam por baixo dela.
        height: 60 + insets.bottom,
        paddingBottom: 8 + insets.bottom,
        paddingTop: 8,
      };
      parent?.setOptions({ tabBarStyle: defaultStyle });
      navigation.setOptions({ tabBarStyle: defaultStyle });
    }

    return () => {
      const defaultStyle = {
        backgroundColor: colors.tabBg,
        borderTopWidth: 1,
        borderTopColor: colors.tabBorder,
        // Mesma altura do _layout: soma a barra de navegação do Android, senão as abas ficam por baixo dela.
        height: 60 + insets.bottom,
        paddingBottom: 8 + insets.bottom,
        paddingTop: 8,
      };
      parent?.setOptions({ tabBarStyle: defaultStyle });
      navigation.setOptions({ tabBarStyle: defaultStyle });
    };
  }, [sheetAberto, navigation, colors.tabBg, colors.tabBorder, insets.bottom]);

  const {
    diaSelecionado,

    setDiaSelecionado,

    semana,

    setSemana,

    selecionarDia,

    diasComAula,

    itensDoDia,

    markedDates,

    mesAtual,

    totalAulas,
  } = useAgendaDias(agendamentosFiltrados, alunoFiltro ? [] : ausencias);

  // A lista de pendências acompanha cada recarga da agenda (troca, cancelamento, nova ausência)
  useEffect(() => {
    conflitosApi
      .pendentes()
      .then(setPendencias)
      .catch(() => setPendencias([]));
    carregarPedidos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agendamentos]);

  function carregarPedidos() {
    solicitacoesApi
      .pendentes()
      .then(setPedidos)
      .catch(() => setPedidos([]));
  }

  useEffect(() => {
    if (params.solicitacoes) setPedidosAbertos(true);
  }, [params.solicitacoes]);

  const abrirAulaPorId = useCallback(
    async (id: number) => {
      try {
        const { data } = await api.get<Agendamento>(`api/agendamentos/${id}`);
        selecionarDia(diaDeDataHora(data.dataHora));
        setAulaSelecionada(data);
      } catch {
        notify.error(tr("x.essa_aula_nao_existe_mais_ou"));
      }
    },
    [selecionarDia],
  );

  useEffect(() => {
    const id = Number(params.abrirAula);
    if (params.abrirAula && Number.isFinite(id)) void abrirAulaPorId(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.abrirAula]);

  // Recarrega ao voltar para a tela (ex.: após criar uma aula).

  const primeiroFoco = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (primeiroFoco.current) {
        primeiroFoco.current = false;

        return;
      }

      void recarregar();
    }, [recarregar]),
  );

  // Filtros vindos de outra tela ("Ver agenda" / recém-criada), equivalente ao location.state do web.

  useEffect(() => {
    if (params.idProfessor) setIdProfessor(String(params.idProfessor));
  }, [params.idProfessor, setIdProfessor]);

  useEffect(() => {
    if (params.idSala) setIdSala(String(params.idSala));
  }, [params.idSala, setIdSala]);

  // "Agenda" no card do aluno: abre a agenda com todas as salas e professores, só com as aulas dele.
  useEffect(() => {
    const id = Number(params.idAluno);
    if (!params.idAluno || !Number.isFinite(id)) return;
    setAlunoFiltro({ id, nome: String(params.nomeAluno || `Aluno #${id}`) });
    setIdSala("");
    setIdProfessor("0");
  }, [params.idAluno, params.nomeAluno, setIdSala, setIdProfessor]);

  const nomeSalaSelecionada = salas.find((s) => String(s.id) === idSala)?.nome;

  const nomeProfessorSelecionado = professores.find(
    (p) => String(p.id) === idProfessor,
  )?.nome;

  const opcoesSala: Opcao[] = [
    { label: tr("x.todas_as_salas"), value: "" },

    ...salas.map((s) => ({ label: s.nome, value: String(s.id) })),
  ];

  const opcoesProfessor: Opcao[] = [
    { label: tr("x.todos_os_professores"), value: "0" },

    ...professores.map((p) => ({ label: p.nome, value: String(p.id) })),
  ];

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top > 0 ? insets.top + 6 : 14 }]}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.title}>{tr("x.agenda")}</Text>
            <Text style={styles.subtitle}>{tr("x.grade_de_aulas_e_horarios")}</Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <TouchableOpacity
              style={styles.monthButton}
              onPress={() => setMesAberto(!mesAberto)}
            >
              <Text style={styles.monthButtonText}>{mesAtual}</Text>
  
              <Feather
                name={mesAberto ? "chevron-up" : "chevron-down"}
                size={16}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.filtros}>
          <TouchableOpacity
            style={[styles.chip, !!idSala && styles.chipAtivo]}
            onPress={() => setFiltroAberto("sala")}
          >
            <Feather
              name="map-pin"
              size={13}
              color={idSala ? colors.primary : colors.textSecondary}
            />

            <Text
              style={[styles.chipText, !!idSala && styles.chipTextAtivo]}
              numberOfLines={1}
            >
              {nomeSalaSelecionada || tr("x.todas_as_salas")}
            </Text>

            <Feather
              name="chevron-down"
              size={14}
              color={idSala ? colors.primary : colors.textMuted}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.chip, idProfessor !== "0" && styles.chipAtivo]}
            onPress={() => setFiltroAberto("professor")}
          >
            <Feather
              name="user"
              size={13}
              color={idProfessor !== "0" ? colors.primary : colors.textSecondary}
            />

            <Text
              style={[
                styles.chipText,
                idProfessor !== "0" && styles.chipTextAtivo,
              ]}
              numberOfLines={1}
            >
              {nomeProfessorSelecionado || tr("x.todos")}
            </Text>

            <Feather
              name="chevron-down"
              size={14}
              color={idProfessor !== "0" ? colors.primary : colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.filtroAlunoLinha}>
          <TouchableOpacity
            style={[styles.chip, !!alunoFiltro && styles.chipAtivo]}
            onPress={() => setFiltroAberto("aluno")}
            accessibilityLabel={tr("x.filtrar_por_aluno")}
          >
            <Feather
              name="users"
              size={13}
              color={alunoFiltro ? colors.primary : colors.textSecondary}
            />

            <Text
              style={[styles.chipText, !!alunoFiltro && styles.chipTextAtivo]}
              numberOfLines={1}
            >
              {alunoFiltro ? tr("x.agenda_de", { v0: alunoFiltro.nome }) : tr("x.todos_os_alunos")}
            </Text>

            {alunoFiltro ? (
              <TouchableOpacity
                onPress={() => setAlunoFiltro(null)}
                hitSlop={8}
                accessibilityLabel={tr("x.limpar_filtro_de_aluno")}
              >
                <Feather name="x" size={14} color={colors.primary} />
              </TouchableOpacity>
            ) : (
              <Feather name="chevron-down" size={14} color={colors.textMuted} />
            )}
          </TouchableOpacity>
        </View>

        {pendencias.length > 0 ? (
          <TouchableOpacity
            style={styles.pendencias}
            activeOpacity={0.85}
            onPress={() => setPendenciasAbertas(true)}
            accessibilityLabel={tr("x.ver_aulas_sem_professor")}
          >
            <Feather name="alert-triangle" size={15} color={colors.warning} />
            <Text style={styles.pendenciasTexto} numberOfLines={1}>
              {pendencias.length === 1
                ? tr("x.1_aula_aguardando_substituto")
                : tr("x.aulas_aguardando_substituto", { v0: pendencias.length })}
            </Text>
            <Feather name="chevron-right" size={16} color={colors.warning} />
          </TouchableOpacity>
        ) : null}

        {pedidos.length > 0 ? (
          <TouchableOpacity
            style={styles.pedidos}
            activeOpacity={0.85}
            onPress={() => setPedidosAbertos(true)}
            accessibilityLabel={tr("x.ver_pedidos_de_aula_dos_alunos")}
          >
            <Feather name="inbox" size={15} color={colors.primary} />
            <Text style={styles.pedidosTexto} numberOfLines={1}>
              {pedidos.length === 1 ? tr("x.1_pedido_de_aula_aguardando") : tr("x.pedidos_de_aula_aguardando", { v0: pedidos.length })}
            </Text>
            <Feather name="chevron-right" size={16} color={colors.primary} />
          </TouchableOpacity>
        ) : null}

        {mesAberto ? (
          <Calendar
            key={idioma}
            current={diaSelecionado}
            markedDates={markedDates}
            markingType="multi-dot"
            firstDay={1}
            hideExtraDays
            theme={{
              backgroundColor: colors.surfaceCard,
              calendarBackground: colors.surfaceCard,
              textSectionTitleColor: colors.textSecondary,
              selectedDayBackgroundColor: colors.primary,
              selectedDayTextColor: '#ffffff',
              todayTextColor: colors.primary,
              dayTextColor: colors.text,
              textDisabledColor: colors.textMuted,
              dotColor: colors.primary,
              selectedDotColor: '#ffffff',
              arrowColor: colors.primary,
              monthTextColor: colors.text,
              indicatorColor: colors.primary,
            }}
            onDayPress={(day: { dateString: string }) => {
              selecionarDia(day.dateString);

              setMesAberto(false);
            }}
            style={styles.fullCalendar}
          />
        ) : (
          <WeekStrip
            semana={semana}
            diaSelecionado={diaSelecionado}
            diasComAula={diasComAula}
            onSelecionarDia={setDiaSelecionado}
            onMudarSemana={setSemana}
          />
        )}
      </View>

      <View style={styles.listaHeader}>
        <Text style={styles.listaTitulo}>
          {formatarDataExtensa(diaSelecionado)}
        </Text>

        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>
            {totalAulas} {totalAulas === 1 ? tr("x.sessao") : tr("x.sessoes")}
          </Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : erro ? (
        <View style={styles.center}>
          <Feather name="wifi-off" size={32} color={colors.textMuted} />

          <Text style={styles.vazioTexto}>{erro}</Text>

          <TouchableOpacity style={styles.retryBtn} onPress={recarregar}>
            <Text style={styles.retryText}>{tr("x.tentar_novamente")}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={itensDoDia}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) =>
            item.tipo === "aula" ? (
              <AulaCard
                agendamento={item.agendamento}
                onPress={() => setAulaSelecionada(item.agendamento)}
              />
            ) : (
              <AusenciaCard
                ausencia={item.ausencia}
                onPress={() => setAusenciaSelecionada(item.ausencia)}
              />
            )
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Feather name="calendar" size={30} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>{tr("x.dia_livre_de_aulas")}</Text>
              <Text style={styles.emptySubtitle}>
                {tr("x.nao_ha_sessoes_agendadas_para_esta")}
              </Text>
              <TouchableOpacity
                style={styles.emptyActionBtn}
                onPress={() => setAcoesAbertas(true)}
                activeOpacity={0.8}
              >
                <Feather name="plus" size={15} color="#fff" />
                <Text style={styles.emptyActionText}>{tr("x.agendar_aula")}</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {/* Botão de Inteligência Artificial imediatamente acima do botão de Adicionar Aula */}
      <View style={styles.fabStack}>
        <TouchableOpacity
          style={styles.fabIa}
          onPress={() => setIaAberta(true)}
          activeOpacity={0.85}
          accessibilityLabel={tr("x.oneia_assistente_de_inteligencia_artificia")}
        >
          <Image
            source={require("../../assets/logo_staroneia.png")}
            style={styles.fabIaIcon}
            resizeMode="contain"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.fab}
          onPress={() => setAcoesAbertas(true)}
          activeOpacity={0.85}
          accessibilityLabel={tr("x.adicionar_aula")}
        >
          <Feather name="plus" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <AssistenteIASheet
        visible={iaAberta}
        onFechar={() => setIaAberta(false)}
        onAlterado={recarregar}
      />

      <SelectSheet
        visible={filtroAberto === "sala"}
        titulo={tr("x.filtrar_por_sala")}
        opcoes={opcoesSala}
        valor={idSala}
        onSelecionar={setIdSala}
        onFechar={() => setFiltroAberto(null)}
      />

      <SelectSheet
        visible={filtroAberto === "professor"}
        titulo={tr("x.filtrar_por_professor")}
        opcoes={opcoesProfessor}
        valor={idProfessor}
        onSelecionar={setIdProfessor}
        onFechar={() => setFiltroAberto(null)}
      />

      <UsuarioPickerSheet
        visible={filtroAberto === "aluno"}
        perfil="aluno"
        selecionadoId={alunoFiltro?.id ?? null}
        onSelecionar={(u) => setAlunoFiltro({ id: u.id, nome: u.nome })}
        onFechar={() => setFiltroAberto(null)}
        opcaoTodos={{ rotulo: tr("x.todos_os_alunos"), onEscolher: () => setAlunoFiltro(null) }}
      />

      <SelectSheet
        visible={pendenciasAbertas}
        titulo={tr("x.aulas_sem_professor")}
        opcoes={pendencias.map((p) => ({
          label: `${dataHoraCurta(p.dataHoraAula)} · ${p.descricaoAula} · ${p.professorAusente} ausente · prazo ${dataHoraCurta(p.prazo)}`,
          value: String(p.agendamentoId),
        }))}
        valor=""
        onSelecionar={(valor) => abrirAulaPorId(Number(valor))}
        onFechar={() => setPendenciasAbertas(false)}
      />

      <SolicitacoesSheet
        visible={pedidosAbertos}
        pedidos={pedidos}
        onFechar={() => setPedidosAbertos(false)}
        onAlterado={() => {
          carregarPedidos();
          void recarregar();
        }}
      />

      <AulaSheet
        visible={!!aulaSelecionada && !editandoAula}
        agendamento={aulaSelecionada}
        podeEditar
        onFechar={() => setAulaSelecionada(null)}
        onEditar={() => setEditandoAula(true)}
        onAlterado={recarregar}
      />

      <AulaEditSheet
        visible={editandoAula}
        agendamento={aulaSelecionada}
        onFechar={() => setEditandoAula(false)}
        onSalvo={() => {
          setEditandoAula(false);

          setAulaSelecionada(null);

          void recarregar();
        }}
      />

      <AusenciaSheet
        visible={!!ausenciaSelecionada}
        ausencia={ausenciaSelecionada}
        podeExcluir
        onFechar={() => setAusenciaSelecionada(null)}
        onExcluida={recarregar}
      />

      <DefinirAusenciaSheet
        visible={definindoAusencia}
        professores={professores}
        onFechar={() => setDefinindoAusencia(false)}
        onCriada={(prof) => {
          // Ausências só aparecem com um professor específico filtrado.

          if (prof !== idProfessor) setIdProfessor(prof);
          else void recarregar();
        }}
      />

      <SelectSheet
        visible={acoesAbertas}
        titulo={tr("x.o_que_deseja_criar")}
        opcoes={[
          { label: tr("x.nova_aula"), value: "aula" },

          { label: tr("x.definir_ausencia"), value: "ausencia" },
        ]}
        valor=""
        onSelecionar={(valor) => {
          if (valor === "aula") {
            router.push({
              pathname: "/(secretary)/agendamento/criar",

              params: { data: diaSelecionado },
            });
          } else {
            setDefinindoAusencia(true);
          }
        }}
        onFechar={() => setAcoesAbertas(false)}
      />
    </View>
  );
}

const getStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    header: {
      paddingHorizontal: 16,
      paddingBottom: 10,
      backgroundColor: colors.surfaceCard,
      borderBottomWidth: 1,
      borderColor: colors.border,
    },

    headerTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },

    title: { fontSize: 20, fontWeight: "800", color: colors.text },
    subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },

    monthButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 10,
      gap: 4,
    },

    monthButtonText: { color: colors.primary, fontWeight: "bold", fontSize: 13.5 },

    filtros: { flexDirection: "row", gap: 10, marginBottom: 10 },

    filtroAlunoLinha: { flexDirection: "row", marginBottom: 14 },

    pendencias: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.warningBg,
      borderColor: colors.warningBorder,
      borderWidth: 1,
      borderRadius: 12,
      paddingVertical: 10,
      paddingHorizontal: 12,
      marginBottom: 14,
    },

    pendenciasTexto: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.warning },

    pedidos: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
      borderWidth: 1,
      borderRadius: 12,
      paddingVertical: 10,
      paddingHorizontal: 12,
      marginBottom: 14,
    },

    pedidosTexto: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.primary },

    chip: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1.5,
      borderColor: colors.borderSubtle,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 12,
    },

    chipAtivo: { backgroundColor: colors.primaryLight, borderColor: colors.primary },

    chipText: { flex: 1, fontSize: 12.5, color: colors.textSecondary, fontWeight: "600" },

    chipTextAtivo: { color: colors.primary },

    fullCalendar: { borderRadius: 12 },

    listaHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 10,
    },

    listaTitulo: { fontSize: 15, fontWeight: "700", color: colors.text },

    countBadge: {
      backgroundColor: colors.surfaceSubtle,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },

    countBadgeText: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.primary,
    },

    listaContagem: { fontSize: 12.5, color: colors.textMuted, fontWeight: "600" },

    listContent: { paddingHorizontal: 16, paddingBottom: 150 },

    center: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 48,
      gap: 10,
    },

    emptyContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 50,
      paddingHorizontal: 24,
    },

    emptyIconCircle: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.primaryLight,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 14,
    },

    emptyTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 6,
    },

    emptySubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 18,
      marginBottom: 18,
    },

    emptyActionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.primary,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 10,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.3,
      shadowRadius: 6,
      elevation: 3,
    },

    emptyActionText: {
      color: "#fff",
      fontSize: 13,
      fontWeight: "700",
    },

    vazioTexto: { fontSize: 14, color: colors.textMuted, textAlign: "center" },

    retryBtn: {
      marginTop: 4,
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: colors.primaryLight,
    },

    retryText: { color: colors.primary, fontWeight: "700", fontSize: 13 },

    fabStack: {
      position: "absolute",
      right: 20,
      bottom: 24,
      alignItems: "center",
      gap: 12,
    },

    fabIa: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.surfaceCard,
      borderWidth: 1.5,
      borderColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 6,
    },

    fabIaIcon: {
      width: 28,
      height: 28,
    },

    fab: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.4,
      shadowRadius: 10,
      elevation: 6,
    },
  });
