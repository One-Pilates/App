import React, { useCallback, useMemo, useRef } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { useCarregar } from "@/hooks/useCarregar";
import { creditosApi } from "@/services/creditos";
import { Cabecalho, Carregando, Erro } from "@/components/aluno/ui";
import CreditoCard from "@/components/creditos/CreditoCard";

/** Aba Créditos do aluno: só visualização dos créditos usados, agendados e restantes, por modalidade. */
export default function StudentCreditsScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const { dados, carregando, erro, recarregar } = useCarregar(creditosApi.meus, []);

  // volta para a aba depois de marcar ou cancelar aula: atualiza os números
  const primeiro = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (primeiro.current) {
        primeiro.current = false;
        return;
      }
      recarregar();
    }, [recarregar]),
  );

  const lista = dados ?? [];
  const totalRestantes = lista.reduce((s, c) => s + Math.max(c.restantes, 0), 0);
  const totalUtilizados = lista.reduce((s, c) => s + c.utilizados, 0);
  const totalAgendados = lista.reduce((s, c) => s + c.agendados, 0);

  return (
    <View style={styles.container}>
      <Cabecalho titulo="Meus créditos" />
      <ScrollView
        contentContainerStyle={styles.conteudo}
        refreshControl={<RefreshControl refreshing={carregando && !!dados} onRefresh={recarregar} tintColor={colors.primary} />}
      >
        {carregando && !dados ? (
          <Carregando />
        ) : erro && !dados ? (
          <Erro mensagem={erro} onTentar={recarregar} />
        ) : (
          <>
            <View style={styles.resumo}>
              <Resumo valor={totalRestantes} rotulo="Disponíveis" destaque styles={styles} />
              <Resumo valor={totalAgendados} rotulo="Agendados" styles={styles} />
              <Resumo valor={totalUtilizados} rotulo="Utilizados" styles={styles} />
            </View>

            <View style={styles.aviso}>
              <Feather name="info" size={15} color={colors.primary} />
              <Text style={styles.avisoTexto}>
                Cada crédito vale só para a sua modalidade: um crédito de Pilates serve apenas para aulas de Pilates.
              </Text>
            </View>

            {lista.length === 0 ? (
              <View style={styles.vazio}>
                <Feather name="credit-card" size={24} color={colors.textMuted} />
                <Text style={styles.vazioTexto}>
                  Você ainda não tem créditos. Fale com a secretaria para contratar um pacote.
                </Text>
              </View>
            ) : (
              lista.map((c) => <CreditoCard key={c.especialidadeId} credito={c} />)
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Resumo({
  valor,
  rotulo,
  destaque = false,
  styles,
}: {
  valor: number;
  rotulo: string;
  destaque?: boolean;
  styles: ReturnType<typeof getStyles>;
}) {
  return (
    <View style={[styles.resumoItem, destaque && styles.resumoDestaque]}>
      <Text style={[styles.resumoValor, destaque && styles.resumoValorDestaque]}>{valor}</Text>
      <Text style={[styles.resumoRotulo, destaque && styles.resumoRotuloDestaque]}>{rotulo}</Text>
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    conteudo: { padding: 16, paddingBottom: 32 },
    resumo: { flexDirection: "row", gap: 10, marginBottom: 12 },
    resumoItem: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceCard,
    },
    resumoDestaque: { backgroundColor: colors.primary, borderColor: colors.primary },
    resumoValor: { fontSize: 24, fontWeight: "800", color: colors.text },
    resumoValorDestaque: { color: "#fff" },
    resumoRotulo: { fontSize: 12, fontWeight: "700", color: colors.textSecondary, marginTop: 2 },
    resumoRotuloDestaque: { color: "#fff" },
    aviso: {
      flexDirection: "row",
      gap: 8,
      alignItems: "flex-start",
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.primaryLight,
      marginBottom: 14,
    },
    avisoTexto: { flex: 1, fontSize: 12.5, color: colors.text, lineHeight: 18 },
    vazio: {
      alignItems: "center",
      gap: 10,
      padding: 24,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: isDark ? colors.surfaceCard : colors.surfaceCard,
    },
    vazioTexto: { fontSize: 13.5, color: colors.textSecondary, textAlign: "center", lineHeight: 19 },
  });
