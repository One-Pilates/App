import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme, ThemeColors } from '@/contexts/ThemeContext';
import { Carregando, Erro } from '@/components/aluno/ui';
import { useCarregar } from '@/hooks/useCarregar';
import { getEtlDashboard, type DashboardEtl } from '@/services/dashboard';

const LARANJA = '#E8590C';

type Kpis = NonNullable<DashboardEtl['kpis']>;

function porcentagem(v: number | null) {
  return v == null ? '—' : `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

function dataCurta(iso: string | null) {
  if (!iso) return '—';
  const [data] = iso.split('T');
  const [a, m, d] = data.split('-');
  return a && m && d ? `${d}/${m}/${a}` : '—';
}

/** Data do snapshot do AACT, tirada do nome do zip (ex.: 20261205_export_ctgov.zip). */
function dataDoSnapshot(snapshot: string | null) {
  const m = snapshot?.match(/^(\d{4})(\d{2})(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

/** KPIs num array de configuração (NF-02.3): trocar ou acrescentar um card não mexe na tela. */
const KPIS: { chave: string; rotulo: string; icone: keyof typeof Feather.glyphMap; valor: (k: Kpis) => string; dica: (k: Kpis) => string }[] = [
  {
    chave: 'estudos',
    rotulo: 'Estudos disponíveis',
    icone: 'database',
    valor: (k) => k.estudos.toLocaleString('pt-BR'),
    dica: () => 'ensaios clínicos na base',
  },
  {
    chave: 'resumo',
    rotulo: 'Artigos com resumo',
    icone: 'file-text',
    valor: (k) => porcentagem(k.pctResumo),
    dica: (k) => `de ${k.referencias.toLocaleString('pt-BR')} artigos da PubMed`,
  },
  {
    chave: 'randomizados',
    rotulo: 'Ensaios randomizados',
    icone: 'shuffle',
    valor: (k) => porcentagem(k.pctRandomizado),
    dica: () => 'entre os estudos com essa informação',
  },
  {
    chave: 'atualizada',
    rotulo: 'Base atualizada em',
    icone: 'refresh-cw',
    valor: (k) => dataCurta(k.atualizadoEm),
    dica: (k) => {
      const d = dataDoSnapshot(k.snapshot);
      return d ? `dados do ClinicalTrials.gov de ${d}` : 'última carga do ETL';
    },
  },
];

type Grafico = 'grupos' | 'anos';

/**
 * Base de evidências (NF-02): quatro KPIs da última carga do ETL e o gráfico de estudos por grupo ou por ano.
 * Só descreve a base; as sugestões de exercícios ficam na pesquisa de evidências da aula.
 */
export default function PainelEvidencias() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const { dados, carregando, erro, recarregar } = useCarregar(getEtlDashboard, []);
  const [grafico, setGrafico] = useState<Grafico>('grupos');

  if (carregando && !dados) return <Carregando />;
  if (erro && !dados) return <Erro mensagem={erro} onTentar={recarregar} />;

  const kpis = dados?.kpis;
  if (!dados || !kpis || kpis.estudos === 0) {
    return (
      <View style={styles.vazio}>
        <Feather name="book-open" size={26} color={colors.primary} />
        <Text style={styles.vazioTitulo}>A base de evidências ainda não foi carregada</Text>
        <Text style={styles.vazioTexto}>Rode a carga do ETL e volte aqui para ver os indicadores.</Text>
      </View>
    );
  }

  const barras =
    grafico === 'grupos'
      ? dados.grupos.map((g) => ({ chave: g.grupo, rotulo: g.rotulo, valor: g.estudos }))
      : [...dados.anos].reverse().map((a) => ({ chave: String(a.ano), rotulo: String(a.ano), valor: a.estudos }));
  const maximo = Math.max(1, ...barras.map((b) => b.valor));
  const descricao = barras.map((b) => `${b.rotulo}: ${b.valor} estudos`).join('; ');

  return (
    <View>
      <View style={styles.kpis}>
        {KPIS.map((c) => (
          <View key={c.chave} style={styles.kpi}>
            <View style={styles.kpiIcone}>
              <Feather name={c.icone} size={16} color={LARANJA} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.kpiRotulo}>{c.rotulo}</Text>
              <Text style={styles.kpiValor}>{c.valor(kpis)}</Text>
              <Text style={styles.kpiDica}>{c.dica(kpis)}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <View style={styles.abas}>
          {(['grupos', 'anos'] as Grafico[]).map((g) => {
            const ativa = g === grafico;
            return (
              <TouchableOpacity
                key={g}
                style={[styles.aba, ativa && styles.abaAtiva]}
                onPress={() => setGrafico(g)}
                accessibilityRole="tab"
                accessibilityState={{ selected: ativa }}
              >
                <Text style={[styles.abaTexto, ativa && styles.abaTextoAtiva]}>
                  {g === 'grupos' ? 'Por grupo' : 'Por ano de conclusão'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.cardTitulo}>
          {grafico === 'grupos' ? 'Estudos por grupo' : 'Estudos por ano de conclusão'}
        </Text>

        <View accessible accessibilityLabel={`Gráfico de barras. ${descricao}`}>
          {barras.length === 0 ? (
            <Text style={styles.kpiDica}>Sem dados para exibir.</Text>
          ) : (
            barras.map((b) => (
              <View key={b.chave} style={styles.linha}>
                <Text style={[styles.linhaRotulo, grafico === 'anos' && styles.linhaRotuloAno]} numberOfLines={1}>
                  {b.rotulo}
                </Text>
                <View style={styles.trilho}>
                  <View style={[styles.barra, { width: `${(b.valor / maximo) * 100}%` }]} />
                </View>
                <Text style={styles.linhaValor}>{b.valor.toLocaleString('pt-BR')}</Text>
              </View>
            ))
          )}
        </View>

        {grafico === 'grupos' ? (
          <Text style={styles.nota}>Um estudo pode pertencer a mais de um grupo; a soma passa do total.</Text>
        ) : (
          <Text style={styles.nota}>Estudos já concluídos, nos últimos 15 anos.</Text>
        )}
      </View>
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    kpis: { gap: 10, marginBottom: 16 },
    kpi: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surfaceCard,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    kpiIcone: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    kpiRotulo: { fontSize: 12.5, color: colors.textSecondary, fontWeight: '600' },
    kpiValor: { fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 2 },
    kpiDica: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
    card: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 16,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    abas: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 10,
      padding: 3,
      marginBottom: 14,
    },
    aba: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
    abaAtiva: { backgroundColor: colors.surfaceCard },
    abaTexto: { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
    abaTextoAtiva: { color: colors.text, fontWeight: '800' },
    cardTitulo: { fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: 12 },
    linha: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
    linhaRotulo: { width: 96, fontSize: 12.5, fontWeight: '600', color: colors.text },
    linhaRotuloAno: { width: 40 },
    trilho: {
      flex: 1,
      height: 12,
      borderRadius: 6,
      backgroundColor: isDark ? '#27272a' : '#f1f5f9',
      overflow: 'hidden',
    },
    barra: { height: '100%', borderRadius: 6, backgroundColor: LARANJA },
    linhaValor: { minWidth: 44, textAlign: 'right', fontSize: 12.5, fontWeight: '700', color: colors.text },
    nota: { fontSize: 11.5, color: colors.textMuted, marginTop: 6, lineHeight: 16 },
    vazio: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 24,
      alignItems: 'center',
      gap: 8,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    vazioTitulo: { fontSize: 15.5, fontWeight: '800', color: colors.text, textAlign: 'center' },
    vazioTexto: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 19 },
  });
