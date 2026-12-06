import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme, ThemeColors } from '@/contexts/ThemeContext';
import { Feather } from '@expo/vector-icons';
import { WeeklyBarChart } from '@/components/dashboard/WeeklyBarChart';
import { notify } from '@/utils/notify';
import {
  DASHBOARD_PERIODS,
  WEEKDAY_SHORT_LABELS,
  rotulosDiasCurtos,
  dashboardErrorMessage,
  getSecretaryDashboard,
  mapSecretaryDashboard,
  getAlunoDashboard,
} from '@/services/dashboard';
import TeacherDashboardContent from '@/components/dashboard/TeacherDashboardContent';
import AlunoDashboardContent from '@/components/dashboard/AlunoDashboardContent';
import PainelEvidencias from '@/components/dashboard/PainelEvidencias';
import { EspecialidadesSecao, LinhaDoTempoCard } from '@/components/dashboard/TendenciasCharts';
import UsuarioPickerSheet, { UsuarioResumo } from '@/components/dashboard/UsuarioPickerSheet';
import { Carregando, Erro } from '@/components/aluno/ui';
import { useCarregar } from '@/hooks/useCarregar';
import { paraISODate, somarDias } from '@/utils/studentUtils';

import { tr, useIdioma, localeAtual } from "@/i18n";
import AcoesTopo from "@/components/AcoesTopo";
/** Visões do dashboard da gestão (NF-03): ninguém edita layout, só troca a visão e o usuário. */
type Visao = 'geral' | 'professor' | 'aluno' | 'evidencias';

const VISOES = (): { valor: Visao; rotulo: string }[] => [
  { valor: 'geral', rotulo: tr("x.geral") },
  { valor: 'professor', rotulo: tr("x.professor") },
  { valor: 'aluno', rotulo: tr("x.aluno") },
  { valor: 'evidencias', rotulo: tr("x.evidencias") },
];

type Kpis = {
  sessoes: string;
  alunos: string;
  diaMaior: string;
  professorMaior: string;
};

type PieItem = { name: string; value: number; percent: number };

const PALETTE = ['#FF6B35', '#FF8C42', '#FFA94D', '#FFB74D', '#f97316', '#fb923c'];
const EMPTY_KPIS: Kpis = { sessoes: '', alunos: '', diaMaior: '', professorMaior: '' };
const ERROR_KPIS: Kpis = { sessoes: '-', alunos: '-', diaMaior: '-', professorMaior: '-' };

export default function DashboardScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const idioma = useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const primeiroNome = user?.nome ? user.nome.split(' ')[0] : 'Bem-vindo';

  const dataExtensa = useMemo(() => {
    try {
      const data = new Date();
      const formatada = data.toLocaleDateString(localeAtual(), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      });
      return formatada.charAt(0).toUpperCase() + formatada.slice(1);
    } catch {
      return tr("x.visao_geral");
    }
  }, [idioma]);

  const [period, setPeriod] = useState(30);
  const [kpis, setKpis] = useState<Kpis>(EMPTY_KPIS);
  const [weekly, setWeekly] = useState<number[]>(WEEKDAY_SHORT_LABELS.map(() => 0));
  const [pie, setPie] = useState<PieItem[]>([]);
  const [hasData, setHasData] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [visao, setVisao] = useState<Visao>('geral');
  const [alvos, setAlvos] = useState<{ professor: UsuarioResumo | null; aluno: UsuarioResumo | null }>({
    professor: null,
    aluno: null,
  });
  const [pickerAberto, setPickerAberto] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadingProfessor, setLoadingProfessor] = useState(false);

  const alvo = visao === 'professor' ? alvos.professor : visao === 'aluno' ? alvos.aluno : null;
  const alunoAlvoId = alvos.aluno?.id ?? null;

  // Dashboard de um aluno, somente leitura (GET /api/dashboard/aluno/{id})
  const alunoDash = useCarregar(async () => {
    if (visao !== 'aluno' || !alunoAlvoId) return null;
    const hoje = new Date();
    return getAlunoDashboard(
      alunoAlvoId,
      paraISODate(somarDias(hoje, -((period || 30) - 1))),
      paraISODate(hoje),
    );
  }, [visao, alunoAlvoId, period]);

  function escolherVisao(nova: Visao) {
    setVisao(nova);
    if ((nova === 'professor' || nova === 'aluno') && !alvos[nova]) setPickerAberto(true);
  }

  const fetchDashboardData = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await getSecretaryDashboard(period || 30);
      const view = mapSecretaryDashboard(data);
      setKpis(view.kpis);
      setWeekly(view.weekly);
      setPie(view.pie);
      setHasData(view.hasData);
    } catch (err) {
      console.warn('Aviso ao buscar dados da secretaria:', err);
      const message = dashboardErrorMessage(
        err,
        tr("x.erro_dashboard_secretaria"),
      );
      setError(message);
      setKpis(ERROR_KPIS);
      setWeekly(WEEKDAY_SHORT_LABELS.map(() => 0));
      setPie([]);
      setHasData(false);
      notify.error(message);
    } finally {
      setLoading(false);
    }
  }, [user?.id, period]);

  useFocusEffect(
    useCallback(() => {
      void fetchDashboardData();
    }, [fetchDashboardData]),
  );

  const primeiroFoco = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (primeiroFoco.current) {
        primeiroFoco.current = false;
        return;
      }
      setRefreshKey((k) => k + 1);
    }, []),
  );

  function atualizar() {
    if (visao === 'geral') {
      void fetchDashboardData();
      setRefreshKey((k) => k + 1);
    }
    else if (visao === 'professor') setRefreshKey((k) => k + 1);
    else if (visao === 'aluno') void alunoDash.recarregar();
  }

  const chartData = {
    labels: rotulosDiasCurtos(),
    datasets: [{ data: weekly }],
  };

  const cards = [
    {
      label: tr("x.sessoes_2"),
      value: kpis.sessoes,
      isText: false,
    },
    {
      label: tr("x.alunos"),
      value: kpis.alunos,
      isText: false,
    },
    {
      label: tr("x.dia_de_pico"),
      value: kpis.diaMaior,
      isText: true,
    },
    {
      label: tr("x.mais_aulas"),
      value: kpis.professorMaior,
      isText: true,
    },
  ];

  const periodText = tr("x.ultimos_dias", { v0: period });

  return (
    <View style={styles.container}>
      {/* Top Brand Bar Laranja com Logo Branca Centralizada */}
      <View style={[styles.topBarHeader, { paddingTop: insets.top > 0 ? insets.top + 8 : 16 }]}>
        <Image
          source={require('../../assets/logoBranca.png')}
          style={styles.brandLogo}
          resizeMode="contain"
        />
        <AcoesTopo style={{ position: 'absolute', right: 20, bottom: 13 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={visao === 'geral' ? loading : visao === 'professor' ? loadingProfessor : false}
            onRefresh={atualizar}
          />
        }
      >
        {/* Saudação e Data */}
        <View style={styles.greetingHeader}>
          <Text style={styles.dateText}>{dataExtensa}</Text>
          <Text style={styles.greetingTitle}>{tr("x.ola")} {primeiroNome}</Text>
        </View>

        {/* Seletor de visão (NF-03) */}
        {/* As quatro abas dividem a largura da tela, para nenhuma ficar cortada na borda. */}
        <View style={styles.visaoRow}>
          {VISOES().map((v) => {
            const ativa = v.valor === visao;
            return (
              <TouchableOpacity
                key={v.valor}
                style={[styles.visaoChip, ativa && styles.chipActive]}
                onPress={() => escolherVisao(v.valor)}
                activeOpacity={0.8}
                accessibilityRole="tab"
                accessibilityState={{ selected: ativa }}
              >
                <Text
                  style={[styles.chipText, ativa && styles.chipTextActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {v.rotulo}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {(visao === 'professor' || visao === 'aluno') && (
          <TouchableOpacity
            style={styles.usuarioCampo}
            onPress={() => setPickerAberto(true)}
            activeOpacity={0.8}
          >
            <Feather name={visao === 'professor' ? 'user' : 'users'} size={16} color={colors.primary} />
            <Text style={[styles.usuarioCampoTexto, !alvo && styles.usuarioCampoPlaceholder]} numberOfLines={1}>
              {alvo?.nome || (visao === 'professor' ? tr("x.escolher_professor") : tr("x.escolher_aluno"))}
            </Text>
            <Feather name="chevron-down" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}

        {alvo && (visao === 'professor' || visao === 'aluno') && (
          <View style={styles.faixa}>
            <Feather name="eye" size={16} color={colors.primary} />
            <Text style={styles.faixaTexto}>
              {tr("x.voce_esta_vendo_o_dashboard_de")} <Text style={styles.faixaNome}>{alvo.nome}</Text> (
              {visao === 'professor' ? tr("x.professor").toLowerCase() : tr("x.aluno").toLowerCase()}). {tr("x.somente_leitura")}
            </Text>
            <TouchableOpacity onPress={() => setVisao('geral')} hitSlop={8}>
              <Text style={styles.faixaVoltar}>{tr("x.voltar_a_visao_geral")}</Text>
            </TouchableOpacity>
          </View>
        )}

        {(visao === 'geral' || (visao === 'professor' && alvo)) && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{tr("x.metricas_do_periodo")}</Text>
            </View>

            {/* Filtro de período */}
            <View style={styles.filterRow}>
              {DASHBOARD_PERIODS.map((p) => {
                const active = p.value === period;
                return (
                  <TouchableOpacity
                    key={p.value}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setPeriod(p.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{p.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {visao === 'evidencias' && <PainelEvidencias />}

        {visao === 'professor' && alvos.professor && (
          <TeacherDashboardContent
            key={alvos.professor.id}
            professorId={alvos.professor.id}
            period={period}
            refreshKey={refreshKey}
            semDadosTexto={tr("x.nao_possui_aulas_registradas_nos", { v0: alvos.professor.nome, v1: periodText })}
            onLoadingChange={setLoadingProfessor}
          />
        )}

        {visao === 'aluno' && alvos.aluno && (
          alunoDash.carregando && !alunoDash.dados ? (
            <Carregando />
          ) : alunoDash.erro && !alunoDash.dados ? (
            <Erro mensagem={alunoDash.erro} onTentar={alunoDash.recarregar} />
          ) : alunoDash.dados ? (
            <AlunoDashboardContent
              dados={alunoDash.dados}
              dias={period}
              onChangeDias={setPeriod}
              pessoa="aluno"
            />
          ) : null
        )}

        {visao === 'geral' && (
          <>
        {error && !loading && (
          <View style={styles.errorBox}>
            <Feather name="alert-triangle" size={20} color={colors.danger} />
            <View style={{ flex: 1 }}>
              <Text style={styles.noDataTitle}>{tr("x.nao_foi_possivel_carregar_os_dados_3")}</Text>
              <Text style={styles.noDataText}>{error}</Text>
            </View>
          </View>
        )}

        {!error && !hasData && !loading && (
          <View style={styles.noData}>
            <Feather name="info" size={20} color={colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={styles.noDataTitle}>{tr("x.sem_registros_no_periodo")}</Text>
              <Text style={styles.noDataText}>
                {tr("x.nao_ha_aulas_registradas_nos")} {periodText}.
              </Text>
            </View>
          </View>
        )}

        {/* KPIs */}
        <View style={styles.kpiGrid}>
          {cards.map((c) => (
            <View key={c.label} style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>{c.label}</Text>
              <Text
                style={[
                  styles.kpiValue,
                  (c.isText || c.value.length > 8) && styles.kpiValueText,
                  loading && styles.kpiValueLoading,
                ]}
                numberOfLines={2}
              >
                {loading ? '—' : c.value || '—'}
              </Text>
            </View>
          ))}
        </View>

        {/* Especialidade mais procurada e pizza por especialidade */}
        <EspecialidadesSecao dias={period} refreshKey={refreshKey} />

        {/* Frequência por dia da semana */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{tr("x.frequencia_por_dia_da_semana")}</Text>
          <Text style={styles.sectionSubtitle}>{tr("x.distribuicao_de_sessoes_de_segunda_a")}</Text>
        </View>
        <View style={styles.chartCard}>
          <WeeklyBarChart data={chartData} height={190} />
          <View style={styles.chartFooter}>
            <Feather name="bar-chart-2" size={14} color={colors.textMuted} />
            <Text style={styles.chartSubtitle}>{tr("x.agendamentos_periodo", { v0: periodText })}</Text>
          </View>
        </View>

        {/* Porcentagem de aulas por professor */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{tr("x.porcentagem_de_aulas_por_professor")}</Text>
        </View>
        <View style={[styles.chartCard, { alignItems: 'stretch' }]}>
          {pie.length === 0 ? (
            <Text style={styles.chartSubtitle}>{tr("x.sem_dados_para_exibir")}</Text>
          ) : (
            pie.map((p, i) => (
              <View key={p.name} style={styles.profRow}>
                <View style={styles.profHeader}>
                  <View style={styles.profNameWrap}>
                    <View
                      style={[styles.dot, { backgroundColor: PALETTE[i % PALETTE.length] }]}
                    />
                    <Text style={styles.profName} numberOfLines={1}>
                      {p.name}
                    </Text>
                  </View>
                  <Text style={styles.profPercent}>
                    {p.percent.toFixed(1)}% ({p.value})
                  </Text>
                </View>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${p.percent}%`,
                        backgroundColor: PALETTE[i % PALETTE.length],
                      },
                    ]}
                  />
                </View>
              </View>
            ))
          )}
        </View>

        {/* Linha do tempo de agendamentos, com filtro por professor */}
        <LinhaDoTempoCard dias={period} filtroProfessor refreshKey={refreshKey} />
          </>
        )}
      </ScrollView>

      <UsuarioPickerSheet
        visible={pickerAberto && (visao === 'professor' || visao === 'aluno')}
        perfil={visao === 'aluno' ? 'aluno' : 'professor'}
        selecionadoId={alvo?.id ?? null}
        onSelecionar={(u) =>
          setAlvos((atual) => ({ ...atual, [visao === 'aluno' ? 'aluno' : 'professor']: u }))
        }
        onFechar={() => setPickerAberto(false)}
      />
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    topBarHeader: {
      backgroundColor: colors.topBarHeader,
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      paddingBottom: 14,
      zIndex: 10,
    },
    brandLogo: { width: 130, height: 32 },
    scroll: { flex: 1 },
    content: {
      paddingHorizontal: 16,
      paddingTop: 18,
      paddingBottom: 40,
    },
    greetingHeader: {
      marginBottom: 16,
    },
    dateText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
      marginBottom: 4,
      letterSpacing: 0.3,
    },
    greetingTitle: {
      fontSize: 24,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.5,
      marginBottom: 4,
    },
    sectionHeader: {
      marginBottom: 12,
      marginTop: 4,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },
    sectionSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },

    // Seletor de visão e filtro de usuário (NF-03)
    visaoRow: { flexDirection: 'row', gap: 6, paddingBottom: 12 },
    visaoChip: {
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: 6,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: colors.surfaceCard,
      borderWidth: 1,
      borderColor: colors.border,
    },
    usuarioCampo: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surfaceCard,
      borderWidth: 1.5,
      borderColor: colors.inputBorder,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 12,
    },
    usuarioCampoTexto: { flex: 1, fontSize: 14.5, fontWeight: '600', color: colors.text },
    usuarioCampoPlaceholder: { color: colors.inputPlaceholder, fontWeight: '500' },
    faixa: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.primaryLight,
      marginBottom: 16,
    },
    faixaTexto: { flex: 1, minWidth: '70%', fontSize: 12.5, color: colors.text, lineHeight: 18 },
    faixaNome: { fontWeight: '800' },
    faixaVoltar: { fontSize: 12.5, fontWeight: '800', color: colors.primary },

    // Filtro
    filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: colors.surfaceCard,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
    chipTextActive: { color: '#fff' },

    // Sem dados / Erro
    noData: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 12,
      backgroundColor: colors.warningBg,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      marginBottom: 16,
    },
    noDataTitle: { fontWeight: '700', color: colors.text, fontSize: 13.5, marginBottom: 2 },
    noDataText: { color: colors.textSecondary, fontSize: 12.5, lineHeight: 17 },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 12,
      backgroundColor: colors.dangerBg,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      marginBottom: 16,
    },

    // KPIs
    kpiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    kpiCard: {
      backgroundColor: colors.surfaceCard,
      width: '48.2%',
      paddingVertical: 14,
      paddingHorizontal: 15,
      borderRadius: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: 'space-between',
      minHeight: 88,
    },
    kpiLabel: {
      fontSize: 12.5,
      color: colors.textSecondary,
      fontWeight: '600',
      marginBottom: 8,
    },
    kpiValue: {
      fontSize: 26,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.4,
    },
    kpiValueText: {
      fontSize: 15.5,
      fontWeight: '700',
      lineHeight: 20,
      letterSpacing: -0.1,
    },
    kpiValueLoading: {
      color: colors.textMuted,
      opacity: 0.5,
    },

    chartCard: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 20,
      alignItems: 'center',
      marginBottom: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.05,
      shadowRadius: 8,
      elevation: 2,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chartFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 10,
    },
    chartSubtitle: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },

    // Professores
    profRow: { marginBottom: 14 },
    profHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    profNameWrap: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 8 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    profName: { color: colors.text, fontSize: 13, fontWeight: '600', flexShrink: 1 },
    profPercent: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
    barTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.border,
      overflow: 'hidden',
    },
    barFill: { height: '100%', borderRadius: 4 },
  });
