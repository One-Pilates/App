import SinoNotificacoes from '@/components/notificacoes/SinoNotificacoes';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme, ThemeColors } from '@/contexts/ThemeContext';
import TeacherDashboardContent from '@/components/dashboard/TeacherDashboardContent';
import PainelEvidencias from '@/components/dashboard/PainelEvidencias';
import { DASHBOARD_PERIODS } from '@/services/dashboard';

import { tr, useIdioma, localeAtual } from "@/i18n";
type Aba = 'meu' | 'evidencias';

export default function DashboardScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const idioma = useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const primeiroNome = user?.nome ? user.nome.split(' ')[0] : tr("x.instrutor");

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
  const [aba, setAba] = useState<Aba>('meu');
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(false);

  // Recarrega ao voltar para a aba Início (como antes) e no "puxar para atualizar"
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

  return (
    <View style={styles.container}>
      {/* Top Brand Bar Laranja com Logo Branca Centralizada */}
      <View style={[styles.topBarHeader, { paddingTop: insets.top > 0 ? insets.top + 8 : 16 }]}>
        <Image
          source={require('../../assets/logoBranca.png')}
          style={styles.brandLogo}
          resizeMode="contain"
        />
        <SinoNotificacoes style={{ position: 'absolute', right: 20, bottom: 19 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => setRefreshKey((k) => k + 1)} />
        }
      >
        {/* Saudação e Data */}
        <View style={styles.greetingHeader}>
          <Text style={styles.dateText}>{dataExtensa}</Text>
          <Text style={styles.greetingTitle}>{tr("x.ola")} {primeiroNome}</Text>
          <Text style={styles.greetingSubtitle}>
            {tr("x.acompanhe_suas_aulas_ministradas_e_a")}
          </Text>
        </View>

        {/* Abas: o próprio dashboard e a base de evidências (NF-03) */}
        <View style={styles.tabs}>
          {(
            [
              ['meu', 'Meu dashboard'],
              ['evidencias', 'Base de evidências'],
            ] as [Aba, string][]
          ).map(([valor, rotulo]) => {
            const ativa = aba === valor;
            return (
              <TouchableOpacity
                key={valor}
                style={[styles.tab, ativa && styles.tabActive]}
                onPress={() => setAba(valor)}
                activeOpacity={0.8}
                accessibilityRole="tab"
                accessibilityState={{ selected: ativa }}
              >
                <Text style={[styles.tabText, ativa && styles.tabTextActive]}>{rotulo}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {aba === 'evidencias' ? (
          <PainelEvidencias />
        ) : (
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

            {user?.id ? (
              <TeacherDashboardContent
                professorId={user.id}
                period={period}
                refreshKey={refreshKey}
                onLoadingChange={setLoading}
              />
            ) : null}
          </>
        )}
      </ScrollView>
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
      textTransform: 'capitalize',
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
    greetingSubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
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

    // Abas
    tabs: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceCard,
      borderRadius: 14,
      padding: 4,
      marginBottom: 18,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tab: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
    tabActive: { backgroundColor: colors.primary },
    tabText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
    tabTextActive: { color: '#fff' },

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

    // TOP 3
    topRow: { marginBottom: 14 },
    topHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    topNameWrap: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 8 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    topName: { color: colors.text, fontSize: 13, fontWeight: '600', flexShrink: 1 },
    topPercent: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
    barTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.border,
      overflow: 'hidden',
    },
    barFill: { height: '100%', borderRadius: 4 },
  });
