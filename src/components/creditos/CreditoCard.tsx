import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import type { CreditoModalidade } from "@/services/creditos";

import { tr, useIdioma } from "@/i18n";
/**
 * Créditos de uma modalidade: restantes em destaque, barra com a proporção usada / agendada / restante e os
 * três números embaixo. Mostrado na aba Créditos do aluno e no perfil do aluno (gestão).
 */
export default function CreditoCard({ credito, children }: { credito: CreditoModalidade; children?: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const { restantes, utilizados, agendados } = credito;
  const excedido = restantes < 0;
  const total = Math.max(1, utilizados + agendados + Math.max(restantes, 0));
  const pct = (n: number) => `${(n / total) * 100}%` as const;

  return (
    <View style={styles.card}>
      <View style={styles.topo}>
        <Text style={styles.nome} numberOfLines={1}>
          {credito.especialidade}
        </Text>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.restantes, excedido && { color: colors.danger }]}>{restantes}</Text>
          <Text style={[styles.restantesRotulo, excedido && { color: colors.danger }]}>
            {excedido ? tr("x.alem_do_pacote") : restantes === 1 ? "restante" : "restantes"}
          </Text>
        </View>
      </View>

      <View
        style={styles.trilho}
        accessible
        accessibilityLabel={`${credito.especialidade}: ${utilizados} utilizados, ${agendados} agendados, ${restantes} restantes`}
      >
        <View style={[styles.parte, { width: pct(utilizados), backgroundColor: colors.textMuted }]} />
        <View style={[styles.parte, { width: pct(agendados), backgroundColor: "#FFA94D" }]} />
        <View style={[styles.parte, { width: pct(Math.max(restantes, 0)), backgroundColor: colors.primary }]} />
      </View>

      <View style={styles.numeros}>
        <Numero cor={colors.textMuted} valor={utilizados} rotulo={tr("x.utilizados")} styles={styles} />
        <Numero cor="#FFA94D" valor={agendados} rotulo={tr("x.agendados")} styles={styles} />
        <Numero cor={colors.primary} valor={Math.max(restantes, 0)} rotulo={tr("x.disponiveis")} styles={styles} />
      </View>
      {children}
    </View>
  );
}

function Numero({
  cor,
  valor,
  rotulo,
  styles,
}: {
  cor: string;
  valor: number;
  rotulo: string;
  styles: ReturnType<typeof getStyles>;
}) {
  return (
    <View style={styles.numero}>
      <View style={[styles.ponto, { backgroundColor: cor }]} />
      <Text style={styles.numeroValor}>{valor}</Text>
      <Text style={styles.numeroRotulo}>{rotulo}</Text>
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 12,
    },
    topo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
    nome: { flex: 1, fontSize: 16, fontWeight: "800", color: colors.text },
    restantes: { fontSize: 28, fontWeight: "800", color: colors.primary, lineHeight: 32 },
    restantesRotulo: { fontSize: 11.5, fontWeight: "700", color: colors.textSecondary },
    trilho: {
      flexDirection: "row",
      height: 10,
      borderRadius: 5,
      overflow: "hidden",
      marginTop: 12,
      backgroundColor: isDark ? "#27272a" : "#e2e8f0",
    },
    parte: { height: "100%" },
    numeros: { flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
    numero: { flexDirection: "row", alignItems: "center", gap: 5 },
    ponto: { width: 8, height: 8, borderRadius: 4 },
    numeroValor: { fontSize: 13.5, fontWeight: "800", color: colors.text },
    numeroRotulo: { fontSize: 12, color: colors.textSecondary },
  });
