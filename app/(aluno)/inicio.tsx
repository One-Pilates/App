import React, { useMemo, useState } from "react";
import { Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter, type RelativePathString } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { useCarregar } from "@/hooks/useCarregar";
import { useNotificacoes } from "@/hooks/useNotificacoes";
import { alunoApi } from "@/services/aluno";
import { Carregando, Erro } from "@/components/aluno/ui";
import AlunoDashboardContent from "@/components/dashboard/AlunoDashboardContent";
import { paraISODate, primeiroNome, somarDias } from "@/utils/studentUtils";

export default function StudentHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const [dias, setDias] = useState(30);
  const { naoLidas } = useNotificacoes(user?.id);

  const { dados, carregando, erro, recarregar } = useCarregar(() => {
    const hoje = new Date();
    return alunoApi.dashboard(paraISODate(somarDias(hoje, -(dias - 1))), paraISODate(hoje));
  }, [dias]);


  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top > 0 ? insets.top + 8 : 16 }]}>
        <Image
          source={require("../../assets/logoBranca.png")}
          style={styles.brandLogo}
          resizeMode="contain"
        />
        <TouchableOpacity
          onPress={() => router.push("/(aluno)/notificacoes" as RelativePathString)}
          accessibilityLabel="Abrir notificações"
          hitSlop={10}
        >
          <Feather name="bell" size={20} color="#fff" />
          {naoLidas > 0 ? <View style={styles.pontoNotificacao} /> : null}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.conteudo}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={carregando && !!dados} onRefresh={recarregar} tintColor={colors.primary} />}
      >
        <Text style={styles.saudacao}>Olá, {primeiroNome(user?.nome) || "aluno"}!</Text>
        <Text style={styles.subtitulo}>Veja como estão o seu pacote e as suas aulas</Text>

        {carregando && !dados ? (
          <Carregando />
        ) : erro && !dados ? (
          <Erro mensagem={erro} onTentar={recarregar} />
        ) : dados ? (
          <>
            <AlunoDashboardContent
              dados={dados}
              dias={dias}
              onChangeDias={setDias}
              onVerCreditos={() => router.push("/(aluno)/creditos" as RelativePathString)}
              onAbrirAula={(id) =>
                router.push({
                  pathname: "/(aluno)/agenda/detalhes/[id]" as RelativePathString,
                  params: { id: String(id) },
                })
              }
            />
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingHorizontal: 18,
      paddingBottom: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.topBarHeader,
    },
    brandLogo: { width: 124, height: 30 },
    pontoNotificacao: {
      position: "absolute",
      top: -2,
      right: -2,
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: "#fde047",
      borderWidth: 1.5,
      borderColor: colors.topBarHeader,
    },
    conteudo: { padding: 18, paddingBottom: 32 },
    saudacao: { color: colors.text, fontSize: 25, fontWeight: "800", marginTop: 4 },
    subtitulo: { color: colors.textSecondary, fontSize: 13, marginTop: 5 },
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
    kpiRotulo: { color: colors.text, fontSize: 12.5, fontWeight: "700", marginTop: 2 },
    kpiDica: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
    cardTitulo: { color: colors.text, fontSize: 15, fontWeight: "800" },
    trilho: { height: 8, borderRadius: 4, marginTop: 6, backgroundColor: isDark ? "#27272a" : "#e2e8f0" },
    barra: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  });
