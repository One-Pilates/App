import React, { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter, type RelativePathString } from "expo-router";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { useTranslation } from "react-i18next";
import { useCarregar } from "@/hooks/useCarregar";
import { alunoApi, mensagemDeErro } from "@/services/aluno";
import { solicitacoesApi, type Solicitacao } from "@/services/solicitacoes";
import { agruparPorDia, formatarDiaCurto, formatarHora, paraISODate, somarDias, type TomSelo } from "@/utils/studentUtils";
import { Cabecalho, CartaoAula, Carregando, Erro, Selo, Vazio } from "./ui";

const DIAS_PEDIDOS_RESPONDIDOS = 7;

const TOM_STATUS: Record<Solicitacao["status"], TomSelo> = {
  PENDENTE: "laranja",
  CONFIRMADA: "verde",
  RECUSADA: "vermelho",
  CANCELADA: "cinza",
  EXPIRADA: "cinza",
};

const DIAS_A_FRENTE = 90;

/** Próximas aulas agendadas do aluno logado (as canceladas e as já realizadas ficam no Histórico). */
export default function StudentAgendaScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => getStyles(colors), [colors]);
  const { t, i18n } = useTranslation();

  const pedidos = useCarregar(async () => {
    const limite = Date.now() - DIAS_PEDIDOS_RESPONDIDOS * 86400000;
    return (await solicitacoesApi.minhas()).filter(
      (p) => p.status === "PENDENTE" || new Date(p.respondidoEm || p.criadoEm).getTime() > limite,
    );
  }, []);
  const [desistindo, setDesistindo] = useState<number | null>(null);
  const [erroPedido, setErroPedido] = useState("");

  const { dados, carregando, erro, recarregar } = useCarregar(async () => {
    const hoje = new Date();
    const aulas = await alunoApi.aulas(paraISODate(hoje), paraISODate(somarDias(hoje, DIAS_A_FRENTE)));
    const agora = Date.now();
    return aulas
      .filter((a) => a.situacao === "AGENDADA" && new Date(a.dataHora).getTime() > agora)
      .sort((a, b) => a.dataHora.localeCompare(b.dataHora));
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const grupos = useMemo(() => agruparPorDia(dados || []), [dados, i18n.language]);

  // volta da tela de solicitar (ou de outra aba): agenda e pedidos atualizados
  const primeiraVez = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (primeiraVez.current) {
        primeiraVez.current = false;
        return;
      }
      void recarregar();
      void pedidos.recarregar();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  async function desistir(id: number) {
    setDesistindo(id);
    setErroPedido("");
    try {
      await solicitacoesApi.cancelarMinha(id);
      void pedidos.recarregar();
    } catch (e) {
      setErroPedido(mensagemDeErro(e));
    } finally {
      setDesistindo(null);
    }
  }

  return (
    <View style={styles.container}>
      <Cabecalho titulo={t("agendaAluno.titulo")} />
      <ScrollView
        contentContainerStyle={styles.conteudo}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={carregando && !!dados}
            onRefresh={() => {
              void recarregar();
              void pedidos.recarregar();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <TouchableOpacity
          style={styles.solicitar}
          onPress={() => router.push("/(aluno)/agenda/solicitar" as RelativePathString)}
          accessibilityLabel={t("agendaAluno.solicitar")}
        >
          <Feather name="plus-circle" size={18} color="#fff" />
          <Text style={styles.solicitarTexto}>{t("agendaAluno.solicitar")}</Text>
        </TouchableOpacity>

        {pedidos.dados && pedidos.dados.length > 0 ? (
          <View style={styles.pedidos}>
            <Text style={styles.dia}>{t("agendaAluno.meusPedidos")}</Text>
            {pedidos.dados.map((p) => (
              <View key={p.id} style={styles.pedido}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pedidoTitulo}>
                    {p.especialidade} · {t("agendaAluno.as", { dia: formatarDiaCurto(p.dataHora), hora: formatarHora(p.dataHora) })}
                  </Text>
                  <Text style={styles.pedidoSub}>
                    {p.professor ? t("agendaAluno.com", { nome: p.professor }) : t("agendaAluno.qualquerProfessor")}
                    {p.resposta && p.status === "RECUSADA" ? ` · ${p.resposta}` : ""}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 6 }}>
                  <Selo rotulo={t(`statusPedido.${p.status}`)} tom={TOM_STATUS[p.status]} />
                  {p.status === "PENDENTE" ? (
                    desistindo === p.id ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <TouchableOpacity onPress={() => desistir(p.id)} hitSlop={8}>
                        <Text style={styles.desistir}>{t("agendaAluno.desistir")}</Text>
                      </TouchableOpacity>
                    )
                  ) : null}
                </View>
              </View>
            ))}
            {erroPedido ? <Text style={styles.erro}>{erroPedido}</Text> : null}
          </View>
        ) : null}

        <Text style={styles.subtitulo}>{t("agendaAluno.proximas")}</Text>
        {carregando && !dados ? (
          <Carregando />
        ) : erro && !dados ? (
          <Erro mensagem={erro} onTentar={recarregar} />
        ) : grupos.length === 0 ? (
          <Vazio titulo={t("agendaAluno.vazioTitulo")} texto={t("agendaAluno.vazioTexto")} />
        ) : (
          grupos.map((g) => (
            <View key={g.chave}>
              <Text style={styles.dia}>{g.rotulo}</Text>
              {g.aulas.map((aula) => (
                <CartaoAula
                  key={aula.agendamentoId}
                  aula={aula}
                  onPress={() =>
                    router.push({
                      pathname: "/(aluno)/agenda/detalhes/[id]" as RelativePathString,
                      params: { id: String(aula.agendamentoId) },
                    })
                  }
                />
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const getStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    conteudo: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 30, flexGrow: 1 },
    subtitulo: { color: colors.textSecondary, fontSize: 13, marginBottom: 12 },
    dia: { color: colors.textSecondary, fontSize: 15, fontWeight: "800", marginTop: 4, marginBottom: 11 },
    solicitar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 13,
      borderRadius: 14,
      marginBottom: 16,
      backgroundColor: colors.primary,
    },
    solicitarTexto: { color: "#fff", fontSize: 15, fontWeight: "800" },
    pedidos: { marginBottom: 10 },
    pedido: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 13,
      marginBottom: 9,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceCard,
    },
    pedidoTitulo: { color: colors.text, fontSize: 14, fontWeight: "800" },
    pedidoSub: { color: colors.textSecondary, fontSize: 12.5, marginTop: 4 },
    desistir: { color: colors.danger, fontSize: 12.5, fontWeight: "800" },
    erro: { color: colors.danger, fontSize: 13, marginBottom: 8 },
  });
