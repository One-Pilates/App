import React, { useCallback, useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter, type RelativePathString } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { useTranslation } from "react-i18next";
import { formatarData } from "@/i18n";
import { useNotificacoesApp } from "@/contexts/NotificacoesContext";
import type { TipoNotificacaoApi } from "@/services/notificacoes";
import { Cabecalho, Carregando, Vazio } from "@/components/aluno/ui";
import { noExpoGo } from "@/utils/notificacoesNativas";

const ICONES: Record<TipoNotificacaoApi, keyof typeof Feather.glyphMap> = {
  AULA_AGENDADA: "calendar",
  AULA_CANCELADA: "x-circle",
  CONFIRMAR_PRESENCA: "bell",
  PRESENCA_CONFIRMADA: "check-circle",
  PRESENCA_CANCELADA: "user-x",
  AUSENCIA_PROFESSOR: "user-minus",
  SUBSTITUTO_NECESSARIO: "alert-triangle",
  LEMBRETE_SUBSTITUTO: "clock",
  PROFESSOR_SUBSTITUIDO: "repeat",
  SOLICITACAO_AGENDAMENTO: "inbox",
  SOLICITACAO_CONFIRMADA: "check-circle",
  SOLICITACAO_RECUSADA: "x-circle",
};

/** Avisos que a gestão resolve dentro da aula (designar substituto). */
const TIPOS_DA_AGENDA = new Set<TipoNotificacaoApi>(["SUBSTITUTO_NECESSARIO", "LEMBRETE_SUBSTITUTO"]);

function quando(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return formatarData(d, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Lista de notificações do usuário logado (aluno, professor, secretaria ou administração). */
export default function NotificacoesTela() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => getStyles(colors), [colors]);
  const { t } = useTranslation();
  const { itens, naoLidas, carregando, recarregar, marcarComoLida, marcarTodasComoLidas } = useNotificacoesApp();
  const aluno = (user?.role || "").toUpperCase() === "ALUNO";
  const gestao = ["SECRETARIA", "ADMINISTRADOR"].includes((user?.role || "").toUpperCase());

  useFocusEffect(
    useCallback(() => {
      void recarregar();
    }, [recarregar]),
  );

  return (
    <View style={styles.container}>
      <Cabecalho titulo={t("notificacoes.titulo")} voltar />
      {naoLidas > 0 ? (
        <TouchableOpacity style={styles.marcarTodas} onPress={marcarTodasComoLidas}>
          <Feather name="check-square" size={15} color={colors.primary} />
          <Text style={styles.marcarTodasTexto}>{t("notificacoes.marcarTodas", { n: naoLidas })}</Text>
        </TouchableOpacity>
      ) : null}
      <ScrollView
        contentContainerStyle={styles.lista}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={recarregar} tintColor={colors.primary} />}
      >
        {noExpoGo ? (
          <Text style={styles.aviso}>
            {t("notificacoes.avisoExpoGo")}
          </Text>
        ) : null}
        {carregando && itens.length === 0 ? (
          <Carregando />
        ) : itens.length === 0 ? (
          <Vazio icone="bell-off" titulo={t("notificacoes.vazioTitulo")} texto={t("notificacoes.vazioTexto")} />
        ) : (
          itens.map((n) => (
            <TouchableOpacity
              key={n.id}
              style={styles.cartao}
              activeOpacity={0.8}
              onPress={() => {
                if (!n.lida) void marcarComoLida(n.id);
                if (aluno && n.agendamentoId && n.tipo !== "AULA_CANCELADA") {
                  router.push({
                    pathname: "/(aluno)/agenda/detalhes/[id]" as RelativePathString,
                    params: { id: String(n.agendamentoId) },
                  });
                } else if (aluno && n.tipo.startsWith("SOLICITACAO_")) {
                  router.push("/(aluno)/agenda" as RelativePathString);
                } else if (gestao && n.tipo === "SOLICITACAO_AGENDAMENTO") {
                  // pedido de aula: abre a lista de pedidos na agenda
                  router.push({
                    pathname: "/(secretary)/agenda" as RelativePathString,
                    params: { solicitacoes: String(Date.now()) },
                  });
                } else if (gestao && n.agendamentoId && TIPOS_DA_AGENDA.has(n.tipo)) {
                  // aula sem professor: abre a aula na agenda, com os substitutos
                  router.push({
                    pathname: "/(secretary)/agenda" as RelativePathString,
                    params: { abrirAula: String(n.agendamentoId) },
                  });
                }
              }}
            >
              <View style={[styles.icone, { backgroundColor: n.lida ? colors.surfaceSubtle : colors.primaryLight }]}>
                <Feather name={ICONES[n.tipo] ?? "bell"} size={17} color={n.lida ? colors.textMuted : colors.primary} />
              </View>
              <View style={styles.textos}>
                <Text style={styles.titulo}>{n.titulo}</Text>
                <Text style={styles.mensagem}>{n.mensagem}</Text>
                <Text style={styles.meta}>{quando(n.criadaEm)}</Text>
              </View>
              {!n.lida ? <View style={styles.ponto} accessibilityLabel={t("notificacoes.naoLida")} /> : null}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const getStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    marcarTodas: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 7,
      paddingHorizontal: 16,
      paddingTop: 12,
    },
    marcarTodasTexto: { color: colors.primary, fontSize: 13, fontWeight: "700" },
    lista: { padding: 16, flexGrow: 1 },
    aviso: { color: colors.textMuted, fontSize: 11.5, lineHeight: 16, marginBottom: 12 },
    cartao: {
      minHeight: 80,
      padding: 12,
      marginBottom: 10,
      flexDirection: "row",
      alignItems: "flex-start",
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceCard,
    },
    icone: { width: 40, height: 40, borderRadius: 11, alignItems: "center", justifyContent: "center" },
    textos: { flex: 1, marginLeft: 11, paddingRight: 8 },
    titulo: { color: colors.text, fontSize: 13, fontWeight: "800" },
    mensagem: { color: colors.textSecondary, fontSize: 12, lineHeight: 16, marginTop: 4 },
    meta: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
    ponto: { width: 8, height: 8, borderRadius: 4, marginTop: 5, backgroundColor: colors.primary },
  });
