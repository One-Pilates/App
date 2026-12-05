import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { useTranslation } from "react-i18next";
import { formatarData } from "@/i18n";
import type { DashboardAluno } from "@/services/aluno";
import { Card, ChipsPeriodo, Selo } from "@/components/aluno/ui";
import { formatarHora, rotuloDia, situacaoDaAula, textoSaldo } from "@/utils/studentUtils";
import { WeeklyBarChart } from "@/components/dashboard/WeeklyBarChart";

/** Ordem fixa de segunda a domingo, com o nome que o backend usa (pt-BR) e o dia do mês de uma semana de referência. */
const DIAS_SEMANA = [
  { nome: "segunda-feira", ref: 7 },
  { nome: "terça-feira", ref: 8 },
  { nome: "quarta-feira", ref: 9 },
  { nome: "quinta-feira", ref: 10 },
  { nome: "sexta-feira", ref: 11 },
  { nome: "sábado", ref: 12 },
  { nome: "domingo", ref: 6 },
];

/** 07/12/2026 é segunda-feira: dá o nome do dia no idioma escolhido via Intl. */
function nomeDia(ref: number, formato: "long" | "short") {
  return formatarData(new Date(2026, 11, ref), { weekday: formato }).replace(/\./g, "");
}

/** Traduz o nome do dia que vem do backend ("segunda-feira"). */
function diaTraduzido(nomePt: string | null | undefined) {
  if (!nomePt) return "—";
  const d = DIAS_SEMANA.find((x) => x.nome === nomePt.toLowerCase());
  const texto = d ? nomeDia(d.ref, "long") : nomePt;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export const PERIODOS_ALUNO = [7, 30, 90];

interface Props {
  dados: DashboardAluno;
  dias: number;
  onChangeDias: (dias: number) => void;
  /** Abre o detalhe da próxima aula; ausente na visão somente leitura da gestão. */
  onAbrirAula?: (agendamentoId: number) => void;
  /** "voce" no portal do aluno; "aluno" quando a gestão vê o dashboard dele. */
  pessoa?: "voce" | "aluno";
  /** Abre a aba Créditos (portal do aluno). */
  onVerCreditos?: () => void;
}

/**
 * Conteúdo do dashboard do portal do aluno: pacote, próxima aula, resumo do período e
 * especialidades. Usado pelo próprio aluno e pela visão "Aluno" da gestão (NF-03).
 */
export default function AlunoDashboardContent({
  dados,
  dias,
  onChangeDias,
  onAbrirAula,
  pessoa = "voce",
  onVerCreditos,
}: Props) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const { t } = useTranslation();
  const voce = pessoa === "voce";
  const periodos = PERIODOS_ALUNO.map((valor) => ({ valor, rotulo: t("comum.dias", { n: valor }) }));

  const pacotesComSaldo = (dados.pacotes || []).filter((p) => p.saldo !== 0);
  const excedido = (dados.saldoTotal ?? 0) < 0;
  const maximo = Math.max(...(dados.aulasPorEspecialidade || []).map((i) => i.quantidade), 1);
  const porDia = new Map((dados.aulasPorDiaSemana || []).map((d) => [d.nome.toLowerCase(), d.quantidade]));
  const semana = DIAS_SEMANA.map((d) => porDia.get(d.nome) ?? 0);

  const proxima = dados.proximaAula ? (
    <Card>
      <View style={styles.linhaEntre}>
        <Text style={styles.proximaTitulo}>{dados.proximaAula.especialidade}</Text>
        <Selo {...situacaoDaAula(dados.proximaAula)} />
      </View>
      <Text style={styles.proximaHora}>
        {rotuloDia(dados.proximaAula.dataHora)} · {formatarHora(dados.proximaAula.dataHora)}
      </Text>
      <Text style={styles.aviso}>
        {dados.proximaAula.professor || t("dashAluno.profNaoInformado")}
        {dados.proximaAula.sala ? ` · ${dados.proximaAula.sala}` : ""}
      </Text>
    </Card>
  ) : null;

  return (
    <>
      <Card style={{ marginTop: 20 }}>
        <View style={styles.linhaEntre}>
          <Text style={styles.rotuloPequeno}>{t("dashAluno.creditosRestantes")}</Text>
          {onVerCreditos ? (
            <TouchableOpacity onPress={onVerCreditos} hitSlop={8} accessibilityRole="link">
              <Text style={styles.link}>{t("comum.verDetalhes")}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <Text style={[styles.saldo, excedido && { color: colors.danger }]}>{dados.saldoTotal}</Text>
        {excedido ? (
          <Text style={[styles.aviso, { color: colors.danger }]}>
            {voce
              ? t("dashAluno.excedidoVoce", { saldo: textoSaldo(dados.saldoTotal) })
              : t("dashAluno.excedidoAluno", { saldo: textoSaldo(dados.saldoTotal) })}
          </Text>
        ) : null}
        {pacotesComSaldo.length > 0 ? (
          <View style={styles.pacotes}>
            {pacotesComSaldo.map((p) => (
              <View key={p.especialidadeId} style={styles.pacoteLinha}>
                <Text style={styles.pacoteNome}>{p.especialidade}</Text>
                <Text style={[styles.pacoteSaldo, p.saldo < 0 && { color: colors.danger }]}>
                  {p.saldo < 0 ? textoSaldo(p.saldo) : t(p.saldo === 1 ? "dashAluno.credito" : "dashAluno.creditosN", { n: p.saldo })}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.aviso}>
            {voce ? t("dashAluno.semCreditosVoce") : t("dashAluno.semCreditosAluno")}
          </Text>
        )}
        <Text style={styles.dicaModalidade}>{t("dashAluno.dicaModalidade")}</Text>
      </Card>

      <Text style={styles.secao}>{t("dashAluno.proximaAula")}</Text>
      {proxima && onAbrirAula ? (
        <TouchableOpacity activeOpacity={0.8} onPress={() => onAbrirAula(dados.proximaAula!.agendamentoId)}>
          {proxima}
        </TouchableOpacity>
      ) : proxima ? (
        proxima
      ) : (
        <Card>
          <Text style={styles.aviso}>
            {voce ? t("dashAluno.semAulasVoce") : t("dashAluno.semAulasAluno")}
          </Text>
        </Card>
      )}

      <View style={[styles.linhaEntre, { marginTop: 8, marginBottom: 12 }]}>
        <Text style={[styles.secao, { marginTop: 0, marginBottom: 0 }]}>{t("dashAluno.resumo")}</Text>
      </View>
      <ChipsPeriodo opcoes={periodos} valor={dias} onChange={onChangeDias} />

      <View style={styles.grade}>
        <Kpi valor={dados.aulasRealizadas} rotulo={t("dashAluno.realizadas")} styles={styles} />
        <Kpi valor={dados.aulasAgendadas} rotulo={t("dashAluno.agendadas")} styles={styles} />
        <Kpi valor={dados.aulasCanceladas} rotulo={t("dashAluno.canceladas")} styles={styles} />
        <Kpi valor={dados.aulasPerdidas} rotulo={t("dashAluno.descontadas")} dica={t("dashAluno.descontadasDica")} styles={styles} />
        <Kpi valor={diaTraduzido(dados.diaSemanaMaisFrequente)} rotulo={t("dashAluno.diaMais")} texto styles={styles} />
        <Kpi valor={dados.horarioMaisFrequente || "—"} rotulo={t("dashAluno.horarioMais")} texto styles={styles} />
      </View>

      <Card>
        <Text style={styles.cardTitulo}>{t("dashAluno.porDia")}</Text>
        <Text style={[styles.aviso, { marginTop: 2, marginBottom: 8 }]}>
          {voce ? t("dashAluno.porDiaVoce") : t("dashAluno.porDiaAluno")}
        </Text>
        <WeeklyBarChart
          data={{ labels: DIAS_SEMANA.map((d) => { const c = nomeDia(d.ref, "short"); return c.charAt(0).toUpperCase() + c.slice(1); }), datasets: [{ data: semana }] }}
          height={170}
        />
      </Card>

      {dados.aulasRealizadas > 0 ? (
        <Card>
          <Text style={styles.cardTitulo}>{t("dashAluno.principais")}</Text>
          {dados.aulasPorEspecialidade.map((i) => (
            <View key={i.nome} style={{ marginTop: 12 }}>
              <View style={styles.linhaEntre}>
                <Text style={styles.pacoteNome}>{i.nome}</Text>
                <Text style={styles.aviso}>{i.quantidade}</Text>
              </View>
              <View style={styles.trilho}>
                <View style={[styles.barra, { width: `${(i.quantidade / maximo) * 100}%` }]} />
              </View>
            </View>
          ))}
          {dados.diaSemanaMaisFrequente ? (
            <Text style={[styles.aviso, { marginTop: 14 }]}>
              {t(voce ? "dashAluno.diaTreinaVoce" : "dashAluno.diaTreinaAluno", {
                dia: diaTraduzido(dados.diaSemanaMaisFrequente).toLowerCase(),
              })}
            </Text>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}

function Kpi({
  valor,
  rotulo,
  dica,
  texto = false,
  styles,
}: {
  valor: number | string;
  rotulo: string;
  dica?: string;
  /** Valor em texto (dia, horário): fonte menor para caber no card. */
  texto?: boolean;
  styles: ReturnType<typeof getStyles>;
}) {
  return (
    <View style={styles.kpi}>
      <Text style={[styles.kpiValor, texto && styles.kpiValorTexto]} numberOfLines={1}>
        {valor}
      </Text>
      <Text style={styles.kpiRotulo}>{rotulo}</Text>
      {dica ? <Text style={styles.kpiDica}>{dica}</Text> : null}
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    link: { color: colors.primary, fontSize: 12.5, fontWeight: "800" },
    dicaModalidade: { color: colors.textMuted, fontSize: 11.5, marginTop: 8 },
    rotuloPequeno: { color: colors.textSecondary, fontSize: 12.5, fontWeight: "600" },
    saldo: { color: colors.primary, fontSize: 44, fontWeight: "800", marginTop: 2 },
    aviso: { color: colors.textSecondary, fontSize: 13, lineHeight: 18, marginTop: 6 },
    pacotes: { marginTop: 10, borderTopWidth: 1, borderTopColor: colors.borderSubtle },
    pacoteLinha: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    pacoteNome: { color: colors.text, fontSize: 14, fontWeight: "600" },
    pacoteSaldo: { color: colors.text, fontSize: 14, fontWeight: "800" },
    secao: { color: colors.text, fontSize: 17, fontWeight: "800", marginTop: 8, marginBottom: 10 },
    linhaEntre: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    proximaTitulo: { flex: 1, color: colors.text, fontSize: 19, fontWeight: "800" },
    proximaHora: { color: colors.primary, fontSize: 15, fontWeight: "800", marginTop: 8 },
    grade: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14, marginBottom: 14 },
    kpi: {
      width: "48%",
      flexGrow: 1,
      padding: 14,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceCard,
    },
    kpiValor: { color: colors.primary, fontSize: 26, fontWeight: "800" },
    kpiValorTexto: { fontSize: 19, lineHeight: 31 },
    kpiRotulo: { color: colors.text, fontSize: 12.5, fontWeight: "700", marginTop: 2 },
    kpiDica: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
    cardTitulo: { color: colors.text, fontSize: 15, fontWeight: "800" },
    trilho: { height: 8, borderRadius: 4, marginTop: 6, backgroundColor: isDark ? "#27272a" : "#e2e8f0" },
    barra: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  });
