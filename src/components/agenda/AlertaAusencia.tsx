import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import type { ConflitoAusencia, ProfessorResumo } from "@/types/agenda";
import { conflitosApi, dataHoraCurta, mensagemErro } from "@/services/conflitos";
import { notify } from "@/utils/notify";

interface Props {
  conflito: ConflitoAusencia;
  /** Secretaria e admin designam o substituto ou cancelam; o professor só vê o aviso. */
  podeGerenciar: boolean;
  onResolvido: () => void;
}

/** Alerta da aula sem professor: prazo, substitutos livres com troca em um toque e cancelamento. */
export default function AlertaAusencia({ conflito, podeGerenciar, onResolvido }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => getStyles(colors), [colors]);
  const [substitutos, setSubstitutos] = useState<ProfessorResumo[] | null>(null);
  const [erroLista, setErroLista] = useState(false);
  const [enviando, setEnviando] = useState<number | "cancelar" | null>(null);
  const [confirmarCancelamento, setConfirmarCancelamento] = useState(false);

  useEffect(() => {
    setSubstitutos(null);
    setErroLista(false);
    setConfirmarCancelamento(false);
    if (!podeGerenciar) return;
    conflitosApi
      .substitutos(conflito.id)
      .then(setSubstitutos)
      .catch(() => setErroLista(true));
  }, [conflito.id, podeGerenciar]);

  async function designar(p: ProfessorResumo) {
    setEnviando(p.id);
    try {
      await conflitosApi.substituir(conflito.id, p.id);
      notify.success(`${p.nome} vai dar a aula. Os alunos foram avisados.`, "Substituto designado");
      onResolvido();
    } catch (e) {
      notify.error(mensagemErro(e, "Não foi possível designar o substituto."));
    } finally {
      setEnviando(null);
    }
  }

  async function cancelar() {
    if (!confirmarCancelamento) {
      setConfirmarCancelamento(true);
      return;
    }
    setEnviando("cancelar");
    try {
      await conflitosApi.cancelar(conflito.id);
      notify.success("Aula cancelada. Os alunos foram avisados e o crédito voltou ao pacote.", "Aula cancelada");
      onResolvido();
    } catch (e) {
      notify.error(mensagemErro(e, "Não foi possível cancelar a aula."));
    } finally {
      setEnviando(null);
    }
  }

  return (
    <View style={styles.caixa}>
      <View style={styles.topo}>
        <Feather name="alert-triangle" size={16} color={colors.warning} />
        <Text style={styles.titulo}>Aula sem professor</Text>
      </View>
      <Text style={styles.texto}>
        {conflito.professorAusente} estará ausente neste horário.{" "}
        {podeGerenciar
          ? `Designe um substituto até ${dataHoraCurta(conflito.prazo)}; sem substituto, a aula é cancelada e o crédito volta aos alunos.`
          : `A secretaria tem até ${dataHoraCurta(conflito.prazo)} para designar um substituto; sem substituto, a aula é cancelada.`}
      </Text>

      {podeGerenciar ? (
        <>
          <Text style={styles.subtitulo}>Professores livres neste horário</Text>
          {erroLista ? (
            <Text style={styles.textoMudo}>Não foi possível carregar os professores.</Text>
          ) : substitutos === null ? (
            <ActivityIndicator color={colors.warning} style={styles.carregando} />
          ) : substitutos.length === 0 ? (
            <Text style={styles.textoMudo}>
              Nenhum professor da especialidade está livre neste horário. Você pode remarcar a aula em "Editar aula" ou cancelá-la.
            </Text>
          ) : (
            substitutos.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={styles.substituto}
                activeOpacity={0.8}
                disabled={enviando !== null}
                onPress={() => designar(p)}
                accessibilityLabel={`Designar ${p.nome}`}
              >
                <Feather name="user-check" size={15} color={colors.primary} />
                <Text style={styles.substitutoNome} numberOfLines={1}>
                  {p.nome}
                </Text>
                {enviando === p.id ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={styles.designar}>Designar</Text>
                )}
              </TouchableOpacity>
            ))
          )}

          <TouchableOpacity
            style={[styles.cancelar, confirmarCancelamento && styles.cancelarConfirmar]}
            activeOpacity={0.8}
            disabled={enviando !== null}
            onPress={cancelar}
          >
            {enviando === "cancelar" ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <Text style={styles.cancelarTexto}>
                {confirmarCancelamento ? "Toque de novo para confirmar o cancelamento" : "Cancelar a aula agora"}
              </Text>
            )}
          </TouchableOpacity>
        </>
      ) : null}
    </View>
  );
}

const getStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    caixa: {
      backgroundColor: colors.warningBg,
      borderColor: colors.warningBorder,
      borderWidth: 1,
      borderRadius: 14,
      padding: 14,
      marginBottom: 16,
    },
    topo: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
    titulo: { fontSize: 15, fontWeight: "bold", color: colors.warning },
    texto: { fontSize: 13, color: colors.text, lineHeight: 19 },
    subtitulo: { fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginTop: 12, marginBottom: 6 },
    textoMudo: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
    carregando: { marginVertical: 8 },
    substituto: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: colors.surfaceCard,
      borderRadius: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
      marginBottom: 6,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    substitutoNome: { flex: 1, fontSize: 14, color: colors.text },
    designar: { fontSize: 13, fontWeight: "bold", color: colors.primary },
    cancelar: {
      marginTop: 10,
      paddingVertical: 10,
      borderRadius: 10,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.dangerBorder,
    },
    cancelarConfirmar: { backgroundColor: colors.dangerBg },
    cancelarTexto: { fontSize: 13, fontWeight: "600", color: colors.danger },
  });
