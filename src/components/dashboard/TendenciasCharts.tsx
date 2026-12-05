import React, { useMemo, useState } from 'react';
import { ActivityIndicator, LayoutChangeEvent, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';
import { Feather } from '@expo/vector-icons';
import { useTheme, ThemeColors } from '@/contexts/ThemeContext';
import { useCarregar } from '@/hooks/useCarregar';
import { getTendencias, type Tendencias } from '@/services/dashboard';
import UsuarioPickerSheet, { type UsuarioResumo } from '@/components/dashboard/UsuarioPickerSheet';

import { tr, useIdioma, localeAtual } from "@/i18n";
/** Cores distintas o bastante para a pizza, começando pelo laranja da marca. */
const CORES = ['#F97316', '#2563EB', '#16A34A', '#9333EA', '#DC2626', '#0891B2', '#CA8A04', '#DB2777', '#64748B'];

const COR_OUTROS = '#64748B';
const CHAVE_OUTROS = '__outros__';
/** Quantas especialidades aparecem pelo nome; da 5ª em diante viram "Outros". */
const MAX_NOMEADAS = 4;

type Fatia = Tendencias['porEspecialidade'][number];

/** Mantém as 4 maiores pelo nome e soma o resto numa fatia "Outros", para o gráfico não ficar poluído. */
export function agruparOutros(fatias: Fatia[]): Fatia[] {
  if (fatias.length <= MAX_NOMEADAS + 1) return fatias;
  const ordenadas = [...fatias].sort((a, b) => b.quantidade - a.quantidade);
  const resto = ordenadas.slice(MAX_NOMEADAS);
  const outros = {
    ...resto[0],
    especialidade: CHAVE_OUTROS,
    quantidade: resto.reduce((t, f) => t + f.quantidade, 0),
    percentual: Math.round(resto.reduce((t, f) => t + f.percentual, 0) * 10) / 10,
  } as Fatia;
  return [...ordenadas.slice(0, MAX_NOMEADAS), outros];
}

function corFatia(f: Fatia, i: number): string {
  return f.especialidade === CHAVE_OUTROS ? COR_OUTROS : CORES[i % CORES.length];
}

function nomeFatia(f: Fatia): string {
  return f.especialidade === CHAVE_OUTROS ? tr("x.outros") : f.especialidade;
}

function useTendencias(dias: number, professorId: number | null, refreshKey: number) {
  return useCarregar(() => getTendencias(dias || 30, professorId), [dias, professorId, refreshKey]);
}

// ------------------------------------------------------------------ especialidades (KPI + pizza)

/** Dashboard Geral: KPI da especialidade mais procurada e pizza com a divisão por especialidade. */
export function EspecialidadesSecao({ dias, refreshKey = 0 }: { dias: number; refreshKey?: number }) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const { dados, carregando, erro } = useTendencias(dias, null, refreshKey);
  const todas = dados?.porEspecialidade ?? [];
  const lider = todas[0];
  const fatias = agruparOutros(todas);

  return (
    <>
      <View style={styles.kpiCard}>
        <View style={styles.kpiIcone}>
          <Feather name="award" size={18} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.kpiLabel}>{tr("x.especialidade_mais_procurada")}</Text>
          <Text style={styles.kpiValue} numberOfLines={1}>
            {carregando && !dados ? '—' : dados?.especialidadeMaisProcurada || '—'}
          </Text>
          {lider ? (
            <Text style={styles.kpiDica}>
              {lider.quantidade} {lider.quantidade === 1 ? tr("x.aluno_agendado") : tr("x.alunos_agendados")} ({lider.percentual.toLocaleString(localeAtual())}%)
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{tr("x.especialidades_2")}</Text>
        <Text style={styles.sectionSubtitle}>{tr("x.alunos_agendados_por_especialidade_no_peri")}</Text>
      </View>
      <View style={styles.chartCard}>
        {carregando && !dados ? (
          <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} />
        ) : erro && !dados ? (
          <Text style={styles.vazio}>{erro}</Text>
        ) : fatias.length === 0 ? (
          <Text style={styles.vazio}>{tr("x.sem_dados_para_exibir")}</Text>
        ) : (
          <View style={styles.pizzaLinha}>
            <Pizza fatias={fatias} tamanho={140} fundo={colors.surfaceCard} />
            <View style={styles.legenda}>
              {fatias.map((f, i) => (
                <View key={f.especialidade} style={styles.legendaItem}>
                  <View style={[styles.dot, { backgroundColor: corFatia(f, i) }]} />
                  <Text style={styles.legendaNome} numberOfLines={1}>
                    {nomeFatia(f)}
                  </Text>
                  <Text style={styles.legendaValor}>{f.percentual.toLocaleString(localeAtual())}%</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>
    </>
  );
}

function Pizza({
  fatias,
  tamanho,
  fundo,
}: {
  fatias: Tendencias['porEspecialidade'];
  tamanho: number;
  fundo: string;
}) {
  const r = tamanho / 2;
  const total = fatias.reduce((s, f) => s + f.quantidade, 0) || 1;
  const descricao = fatias.map((f) => `${nomeFatia(f)} ${f.percentual}%`).join(', ');
  let angulo = -Math.PI / 2;

  return (
    <View accessible accessibilityLabel={tr("x.grafico_de_pizza", { v0: descricao })}>
      <Svg width={tamanho} height={tamanho}>
        {fatias.length === 1 ? (
          <Circle cx={r} cy={r} r={r} fill={CORES[0]} />
        ) : (
          fatias.map((f, i) => {
            const fracao = f.quantidade / total;
            const inicio = angulo;
            const fim = angulo + fracao * Math.PI * 2;
            angulo = fim;
            const x1 = r + r * Math.cos(inicio);
            const y1 = r + r * Math.sin(inicio);
            const x2 = r + r * Math.cos(fim);
            const y2 = r + r * Math.sin(fim);
            const grande = fracao > 0.5 ? 1 : 0;
            return (
              <Path
                key={f.especialidade}
                d={`M ${r} ${r} L ${x1} ${y1} A ${r} ${r} 0 ${grande} 1 ${x2} ${y2} Z`}
                fill={corFatia(f, i)}
                stroke={fundo}
                strokeWidth={1.5}
              />
            );
          })
        )}
        {/* furo central: vira rosca, mais fácil de ler no celular */}
        <Circle cx={r} cy={r} r={r * 0.52} fill={fundo} />
      </Svg>
    </View>
  );
}

// ------------------------------------------------------------------ linha do tempo

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function rotuloPonto(inicio: string, agrupamento: Tendencias['agrupamento']) {
  const [a, m, d] = inicio.split('-').map(Number);
  if (agrupamento === 'MES') return `${MESES[m - 1]}/${String(a).slice(2)}`;
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/**
 * Linha do tempo de agendamentos (aulas) no período. Com {@code filtroProfessor}, mostra um seletor
 * "Todos os professores / um professor" (gestão); sem ele, usa o {@code professorId} fixo (professor).
 */
export function LinhaDoTempoCard({
  dias,
  professorId = null,
  filtroProfessor = false,
  refreshKey = 0,
}: {
  dias: number;
  professorId?: number | null;
  filtroProfessor?: boolean;
  refreshKey?: number;
}) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const [escolhido, setEscolhido] = useState<UsuarioResumo | null>(null);
  const [picker, setPicker] = useState(false);
  const alvo = filtroProfessor ? escolhido?.id ?? null : professorId;
  const { dados, carregando, erro, recarregar } = useTendencias(dias, alvo, refreshKey);
  const [largura, setLargura] = useState(0);

  const subtitulo =
    dados?.agrupamento === 'MES' ? tr("x.aulas_por_mes") : dados?.agrupamento === 'SEMANA' ? tr("x.aulas_por_semana") : tr("x.aulas_por_dia");

  return (
    <>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{tr("x.agendamentos_no_tempo")}</Text>
        <Text style={styles.sectionSubtitle}>
          {subtitulo} {tr("x.nos_ultimos_dias", { v0: dias })}
        </Text>
      </View>
      <View style={[styles.chartCard, { alignItems: 'stretch' }]}>
        {filtroProfessor ? (
          <View style={styles.filtroLinha}>
            <TouchableOpacity style={styles.filtro} onPress={() => setPicker(true)} activeOpacity={0.8}>
              <Feather name="user" size={14} color={colors.primary} />
              <Text style={styles.filtroTexto} numberOfLines={1}>
                {escolhido?.nome ?? tr("x.todos_os_professores")}
              </Text>
              <Feather name="chevron-down" size={16} color={colors.textMuted} />
            </TouchableOpacity>
            {escolhido ? (
              <TouchableOpacity onPress={() => setEscolhido(null)} hitSlop={8} accessibilityLabel={tr("x.ver_todos_os_professores")}>
                <Feather name="x-circle" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        <View onLayout={(e: LayoutChangeEvent) => setLargura(e.nativeEvent.layout.width)}>
          {carregando && !dados ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 40 }} />
          ) : erro && !dados ? (
            <TouchableOpacity onPress={recarregar}>
              <Text style={styles.vazio}>{erro} Toque para tentar de novo.</Text>
            </TouchableOpacity>
          ) : dados && largura > 0 ? (
            <GraficoLinha dados={dados} largura={largura} colors={colors} />
          ) : null}
        </View>

        {dados ? (
          <Text style={styles.rodape}>
            {dados.totalAgendamentos} {dados.totalAgendamentos === 1 ? tr("x.aula_min") : tr("x.aulas_min")} {tr("x.no_periodo")}
          </Text>
        ) : null}
      </View>

      {filtroProfessor ? (
        <UsuarioPickerSheet
          visible={picker}
          perfil="professor"
          selecionadoId={escolhido?.id ?? null}
          onSelecionar={setEscolhido}
          onFechar={() => setPicker(false)}
        />
      ) : null}
    </>
  );
}

function GraficoLinha({ dados, largura, colors }: { dados: Tendencias; largura: number; colors: ThemeColors }) {
  const pontos = dados.linhaDoTempo;
  const altura = 180;
  const margem = { esq: 30, dir: 10, topo: 12, base: 26 };
  const w = largura - margem.esq - margem.dir;
  const h = altura - margem.topo - margem.base;
  const maximo = Math.max(1, ...pontos.map((p) => p.quantidade));
  const passoY = Math.max(1, Math.ceil(maximo / 4));
  const topoEixo = passoY * 4;
  const x = (i: number) => margem.esq + (pontos.length <= 1 ? w / 2 : (i * w) / (pontos.length - 1));
  const y = (v: number) => margem.topo + h - (v / topoEixo) * h;
  const linha = pontos.map((p, i) => `${x(i)},${y(p.quantidade)}`).join(' ');
  const area = pontos.length
    ? `M ${x(0)} ${y(0)} ` + pontos.map((p, i) => `L ${x(i)} ${y(p.quantidade)}`).join(' ') + ` L ${x(pontos.length - 1)} ${y(0)} Z`
    : '';
  // até ~5 rótulos no eixo X para não encavalar
  const cada = Math.max(1, Math.ceil(pontos.length / 5));
  const pico = pontos.reduce((m, p, i) => (p.quantidade > pontos[m].quantidade ? i : m), 0);
  const descricao = pontos.map((p) => `${rotuloPonto(p.inicio, dados.agrupamento)}: ${p.quantidade}`).join('; ');

  return (
    <View accessible accessibilityLabel={tr("x.grafico_de_linha", { v0: descricao })}>
      <Svg width={largura} height={altura}>
        {[0, 1, 2, 3, 4].map((k) => (
          <G key={k}>
            <Line
              x1={margem.esq}
              x2={largura - margem.dir}
              y1={y(k * passoY)}
              y2={y(k * passoY)}
              stroke={colors.border}
              strokeWidth={1}
              strokeDasharray={k === 0 ? undefined : '3,4'}
            />
            <SvgText x={margem.esq - 6} y={y(k * passoY) + 4} fontSize={10} fill={colors.textMuted} textAnchor="end">
              {k * passoY}
            </SvgText>
          </G>
        ))}
        {area ? <Path d={area} fill="#F97316" fillOpacity={0.12} /> : null}
        <Polyline points={linha} fill="none" stroke="#F97316" strokeWidth={2.5} strokeLinejoin="round" />
        {pontos.length <= 40
          ? pontos.map((p, i) => <Circle key={p.inicio} cx={x(i)} cy={y(p.quantidade)} r={2.5} fill="#F97316" />)
          : null}
        {pontos.length > 0 && pontos[pico].quantidade > 0 ? (
          <SvgText x={x(pico)} y={y(pontos[pico].quantidade) - 7} fontSize={10.5} fontWeight="bold" fill={colors.text} textAnchor="middle">
            {pontos[pico].quantidade}
          </SvgText>
        ) : null}
        {pontos.map((p, i) =>
          i % cada === 0 || i === pontos.length - 1 ? (
            <SvgText
              key={`r${p.inicio}`}
              x={x(i)}
              y={altura - 8}
              fontSize={10}
              fill={colors.textMuted}
              textAnchor={i === 0 ? 'start' : i === pontos.length - 1 ? 'end' : 'middle'}
            >
              {rotuloPonto(p.inicio, dados.agrupamento)}
            </SvgText>
          ) : null,
        )}
      </Svg>
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    sectionHeader: { marginBottom: 12, marginTop: 4 },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
    sectionSubtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
    kpiCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surfaceCard,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 14,
      paddingHorizontal: 15,
      marginBottom: 20,
    },
    kpiIcone: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    kpiLabel: { fontSize: 12.5, color: colors.textSecondary, fontWeight: '600' },
    kpiValue: { fontSize: 19, fontWeight: '800', color: colors.text, marginTop: 2 },
    kpiDica: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
    chartCard: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 16,
      marginBottom: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.05,
      shadowRadius: 8,
      elevation: 2,
      borderWidth: 1,
      borderColor: colors.border,
    },
    vazio: { color: colors.textMuted, fontSize: 12.5, fontWeight: '600', textAlign: 'center', paddingVertical: 16 },
    pizzaLinha: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    legenda: { flex: 1, gap: 8 },
    legendaItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    legendaNome: { flex: 1, fontSize: 12.5, fontWeight: '600', color: colors.text },
    legendaValor: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
    dot: { width: 10, height: 10, borderRadius: 5 },
    filtroLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
    filtro: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1.5,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    filtroTexto: { flex: 1, fontSize: 13.5, fontWeight: '600', color: colors.text },
    rodape: { fontSize: 11.5, color: colors.textMuted, marginTop: 6, textAlign: 'center' },
  });
