import React from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme } from "@/contexts/ThemeContext";
import { tr, useIdioma } from "@/i18n";

/** Liga e desliga o modo escuro do app. A escolha fica salva no aparelho. */
export default function SeletorTema() {
  useIdioma();
  const { colors, isDark, toggleTheme } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surfaceCard, borderColor: colors.border }]}>
      <View style={[styles.icone, { backgroundColor: colors.primaryLight }]}>
        <Feather name={isDark ? "moon" : "sun"} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1, marginLeft: 13 }}>
        <Text style={[styles.titulo, { color: colors.text }]}>{tr("x.modo_escuro")}</Text>
        <Text style={[styles.ajuda, { color: colors.textSecondary }]}>
          {isDark ? tr("x.tema_escuro_ativo_em_todo_o") : tr("x.ative_o_tema_escuro_em_todo")}
        </Text>
      </View>
      <Switch
        value={isDark}
        onValueChange={toggleTheme}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor="#fff"
        accessibilityLabel={tr("x.modo_escuro")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 18, padding: 15, borderRadius: 17, borderWidth: 1, flexDirection: "row", alignItems: "center" },
  icone: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 15, fontWeight: "700" },
  ajuda: { fontSize: 12, marginTop: 3 },
});
