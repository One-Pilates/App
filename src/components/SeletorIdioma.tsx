import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/contexts/ThemeContext";
import { IDIOMAS, idiomaAtual, mudarIdioma } from "@/i18n";

/** Escolha do idioma do app (português é o padrão). A escolha fica salva no aparelho. */
export default function SeletorIdioma({ compacto = false }: { compacto?: boolean }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const atual = idiomaAtual();

  return (
    <View style={[styles.card, { backgroundColor: colors.surfaceCard, borderColor: colors.border }, compacto && styles.compacto]}>
      {!compacto ? (
        <View style={styles.topo}>
          <View style={[styles.icone, { backgroundColor: colors.primaryLight }]}>
            <Feather name="globe" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1, marginLeft: 13 }}>
            <Text style={[styles.titulo, { color: colors.text }]}>{t("idioma.titulo")}</Text>
            <Text style={[styles.ajuda, { color: colors.textSecondary }]}>{t("idioma.ajuda")}</Text>
          </View>
        </View>
      ) : null}
      <View style={styles.opcoes} accessibilityRole="radiogroup" accessibilityLabel={t("idioma.titulo")}>
        {IDIOMAS.map((i) => {
          const ativo = i.codigo === atual;
          return (
            <TouchableOpacity
              key={i.codigo}
              style={[
                styles.opcao,
                { borderColor: ativo ? colors.primary : colors.borderSubtle, backgroundColor: ativo ? colors.primary : "transparent" },
              ]}
              onPress={() => mudarIdioma(i.codigo)}
              accessibilityRole="radio"
              accessibilityState={{ selected: ativo }}
              accessibilityLabel={i.nome}
            >
              <Text style={styles.bandeira}>{i.bandeira}</Text>
              <Text style={[styles.opcaoTexto, { color: ativo ? "#fff" : colors.text }]} numberOfLines={1}>
                {i.codigo === "pt" ? "PT-BR" : i.codigo.toUpperCase()}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 18, padding: 15, borderRadius: 17, borderWidth: 1 },
  compacto: { marginTop: 0, padding: 0, borderWidth: 0, backgroundColor: "transparent" },
  topo: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  icone: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 15, fontWeight: "700" },
  ajuda: { fontSize: 12, marginTop: 3 },
  opcoes: { flexDirection: "row", gap: 8 },
  opcao: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  bandeira: { fontSize: 15 },
  opcaoTexto: { fontSize: 13, fontWeight: "800" },
});
