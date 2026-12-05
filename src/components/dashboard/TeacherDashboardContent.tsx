import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme, ThemeColors } from '@/contexts/ThemeContext';
import { WeeklyBarChart } from '@/components/dashboard/WeeklyBarChart';
import { LinhaDoTempoCard } from '@/components/dashboard/TendenciasCharts';
import { notify } from '@/utils/notify';
import {
  WEEKDAY_SHORT_LABELS,
  rotulosDiasCurtos,
  dashboardErrorMessage,
  getTeacherDashboard,
  mapTeacherDashboard,
} from '@/services/dashboard';

import { tr, useIdioma } from "@/i18n";
type Kpis = { sessoes: string; alunos: string; diaMaior: string; especialidade: string };
type TopItem = { name: string; percent: number };

const PALETTE = ['#FF6B35', '#FF8C42', '#FFA94D', '#FFB74D'];
const EMPTY_KPIS: Kpis = { sessoes: '0', alunos: '0', diaMaior: '-', especialidade: '-' };
const ERROR_KPIS: Kpis = { sessoes: '-', alunos: '-', diaMaior: '-', especialidade: '-' };

interface Props {
  professorId: number;
  period: number;
  /** Muda a cada "puxar para atualizar" da tela, para recarregar os dados. */
  refreshKey?: number;
  /** Texto do aviso sem aulas: o professor lê "Você", a gestão lê o nome do professor. */
  semDadosTexto?: string;
  onLoadingChange?: (loading: boolean) => void;
}

/**
 * Conteúdo do dashboard do professor (KPIs, frequência por dia e top 3 especialidades).
 * Usado no dashboard do próprio professor e na visão "Professor" da gestão (NF-03).
 */
export default function TeacherDashboardContent({
  professorId,
  period,
  refreshKey = 0,
  semDadosTexto,
  onLoadingChange,
}: Props) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const [kpis, setKpis] = useState<Kpis>(EMPTY_KPIS);
  const [weekly, setWeekly] = useState<number[]>(WEEKDAY_SHORT_LABELS.map(() => 0));
  const [top, setTop] = useState<TopItem[]>([]);
  const [hasData, setHasData] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    onLoadingChange?.(true);
    setError(null);
    try {
      const view = mapTeacherDashboard(await getTeacherDashboard(professorId, period || 30));
      setKpis(view.kpis);
      setWeekly(view.weekly);
      setTop(view.top);
      setHasData(view.hasData);
    } catch (err) {
      const message = dashboardErrorMessage(err, 'Não foi possível carregar o dashboard do professor.');
      setError(message);
      setKpis(ERROR_KPIS);
      setWeekly(WEEKDAY_SHORT_LABELS.map(() => 0));
      setTop([]);
      setHasData(false);
      notify.error(message);
    } finally {
      setLoading(false);
      onLoadingChange?.(false);
    }
  }, [professorId, period, onLoadingChange]);

  useEffect(() => {
    carregar();
  }, [carregar, refreshKey]);

  const periodText = tr("x.ultimos_dias", { v0: period });
  const cards = [
    { label: tr("x.sessoes_2"), value: kpis.sessoes, isText: false },
    { label: tr("x.alunos"), value: kpis.alunos, isText: false },
    { label: tr("x.dia_de_pico"), value: kpis.diaMaior, isText: true },
    { label: tr("x.especialidade"), value: kpis.especialidade, isText: true },
  ];

  return (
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
            <Text style={styles.noDataTitle}>{tr("x.nenhuma_aula_agendada")}</Text>
            <Text style={styles.noDataText}>
              {semDadosTexto || tr("x.voce_nao_possui_aulas_registradas_nos", { v0: periodText })}
            </Text>
          </View>
        </View>
      )}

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

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{tr("x.frequencia_por_dia_da_semana")}</Text>
        <Text style={styles.sectionSubtitle}>{tr("x.distribuicao_de_sessoes_de_segunda_a")}</Text>
      </View>
      <View style={styles.chartCard}>
        <WeeklyBarChart data={{ labels: rotulosDiasCurtos(), datasets: [{ data: weekly }] }} height={190} />
        <View style={styles.chartFooter}>
          <Feather name="bar-chart-2" size={14} color={colors.textMuted} />
          <Text style={styles.chartSubtitle}>{tr("x.agendamentos_periodo", { v0: periodText })}</Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{tr("x.top_3_aulas_mais_realizadas")}</Text>
      </View>
      <View style={[styles.chartCard, { alignItems: 'stretch' }]}>
        {top.length === 0 ? (
          <Text style={styles.chartSubtitle}>{tr("x.sem_dados_para_exibir")}</Text>
        ) : (
          top.map((t, i) => (
            <View key={t.name} style={styles.topRow}>
              <View style={styles.topHeader}>
                <View style={styles.topNameWrap}>
                  <View style={[styles.dot, { backgroundColor: PALETTE[i % PALETTE.length] }]} />
                  <Text style={styles.topName} numberOfLines={1}>
                    {t.name}
                  </Text>
                </View>
                <Text style={styles.topPercent}>{t.percent.toFixed(1)}%</Text>
              </View>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.min(t.percent, 100)}%`, backgroundColor: PALETTE[i % PALETTE.length] },
                  ]}
                />
              </View>
            </View>
          ))
        )}
      </View>

      <LinhaDoTempoCard dias={period} professorId={professorId} refreshKey={refreshKey} />
    </>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    sectionHeader: { marginBottom: 12, marginTop: 4 },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
    sectionSubtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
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
    kpiLabel: { fontSize: 12.5, color: colors.textSecondary, fontWeight: '600', marginBottom: 8 },
    kpiValue: { fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
    kpiValueText: { fontSize: 15.5, fontWeight: '700', lineHeight: 20, letterSpacing: -0.1 },
    kpiValueLoading: { color: colors.textMuted, opacity: 0.5 },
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
    chartFooter: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
    chartSubtitle: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
    topRow: { marginBottom: 14 },
    topHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    topNameWrap: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 8 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    topName: { color: colors.text, fontSize: 13, fontWeight: '600', flexShrink: 1 },
    topPercent: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
    barTrack: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
    barFill: { height: '100%', borderRadius: 4 },
  });
