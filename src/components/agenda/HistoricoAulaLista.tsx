import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import type { HistoricoAula } from "@/types/agenda";
import { conflitosApi } from "@/services/conflitos";

import { tr, useIdioma } from "@/i18n";
const ICONES: Record<HistoricoAula["acao"], keyof typeof Feather.glyphMap> = {
  CONFLITO_AUSENCIA: "alert-triangle",
  PROFESSOR_TROCADO: "repeat",
  CANCELADA: "x-circle",
  CONFLITO_RESOLVIDO: "check-circle",
};

function quando(iso: string) {
  if (!iso || iso.length < 16) return "";
  return `${iso.substring(8, 10)}/${iso.substring(5, 7)} ${iso.substring(11, 16)}`;
}

/** Quem trocou o professor, cancelou ou resolveu o alerta da aula, e por quê. Some quando não há registro. */
export default function HistoricoAulaLista({ agendamentoId, versao }: { agendamentoId: number; versao?: unknown }) {
  const { colors } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors), [colors]);
  const [itens, setItens] = useState<HistoricoAula[]>([]);

  useEffect(() => {
    let ativo = true;
    conflitosApi
      .historico(agendamentoId)
      .then((h) => ativo && setItens(h))
      .catch(() => ativo && setItens([]));
    return () => {
      ativo = false;
    };
  }, [agendamentoId, versao]);

  if (itens.length === 0) return null;

  return (
    <View style={styles.caixa}>
      <Text style={styles.titulo}>{tr("x.historico_da_aula")}</Text>
      {itens.map((h) => (
        <View key={h.id} style={styles.item}>
          <Feather name={ICONES[h.acao] ?? "info"} size={14} color={colors.textSecondary} style={styles.icone} />
          <View style={styles.flex1}>
            <Text style={styles.detalhe}>{h.detalhe}</Text>
            <Text style={styles.meta}>
              {h.autor} · {quando(h.registradoEm)}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const getStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    caixa: { marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.borderSubtle },
    titulo: { fontSize: 13, fontWeight: "bold", color: colors.textSecondary, marginBottom: 8 },
    item: { flexDirection: "row", gap: 10, marginBottom: 10 },
    icone: { marginTop: 2 },
    flex1: { flex: 1 },
    detalhe: { fontSize: 13, color: colors.text, lineHeight: 18 },
    meta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  });
