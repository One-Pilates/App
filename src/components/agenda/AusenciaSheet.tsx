import { useMemo } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import api from "@/services/api";
import { notify } from "@/utils/notify";
import { Ausencia } from "@/types/agenda";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";
import { formatarDataBr, horaDeDataHora } from "@/utils/utils";

import { tr, useIdioma } from "@/i18n";
interface Props {
  visible: boolean;
  ausencia: Ausencia | null;
  podeExcluir: boolean;
  onFechar: () => void;
  onExcluida: () => void;
}

export default function AusenciaSheet({
  visible,
  ausencia,
  podeExcluir,
  onFechar,
  onExcluida,
}: Props) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  if (!ausencia) return null;

  function excluir() {
    Alert.alert(tr("x.excluir_ausencia"), tr("x.esta_acao_nao_pode_ser_desfeita"), [
      { text: tr("x.cancelar"), style: "cancel" },
      {
        text: tr("x.sim_excluir"),
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`api/ausencias/${ausencia!.id}`);
            notify.success(tr("x.ausencia_excluida_com_sucesso"));
            onFechar();
            onExcluida();
          } catch (error) {
            console.warn("Aviso ao excluir ausência:", error);
            notify.error(tr("x.erro_ao_excluir_ausencia_tente_novamente"));
          }
        },
      },
    ]);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent={true}
      onRequestClose={onFechar}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.overlayTop}
          activeOpacity={1}
          onPress={onFechar}
        />

        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerTitulo}>
              <View style={styles.icone}>
                <Feather name="slash" size={18} color={colors.textSecondary} />
              </View>

              <Text style={styles.titulo}>{tr("x.ausencia_do_professor")}</Text>
            </View>

            <TouchableOpacity style={styles.iconBtn} onPress={onFechar}>
              <Feather name="x" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.body}>
            <View style={styles.bloco}>
              <Text style={styles.rotulo}>{tr("x.motivo")}</Text>
              <Text style={styles.valor}>
                {ausencia.motivo || tr("x.nao_informado")}
              </Text>
            </View>

            <View style={styles.linha}>
              <View style={styles.linhaRotulo}>
                <Feather name="calendar" size={14} color={colors.textSecondary} />
                <Text style={styles.rotulo}>{tr("x.inicio")}</Text>
              </View>

              <Text style={styles.valorLinha}>
                {formatarDataBr(ausencia.dataInicio)} às{" "}
                {horaDeDataHora(ausencia.dataInicio)}
              </Text>
            </View>

            <View style={styles.linha}>
              <View style={styles.linhaRotulo}>
                <Feather name="clock" size={14} color={colors.textSecondary} />
                <Text style={styles.rotulo}>{tr("x.fim")}</Text>
              </View>

              <Text style={styles.valorLinha}>
                {formatarDataBr(ausencia.dataFim)} às{" "}
                {horaDeDataHora(ausencia.dataFim)}
              </Text>
            </View>

            {podeExcluir && (
              <TouchableOpacity style={styles.btnExcluir} onPress={excluir}>
                <Feather name="trash-2" size={16} color="#fff" />
                <Text style={styles.btnExcluirTexto}>{tr("x.excluir_ausencia_2")}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: isDark ? "rgba(0,0,0,0.68)" : "rgba(0,0,0,0.4)",
    },

    overlayTop: { flex: 1 },

    sheet: {
      backgroundColor: colors.surfaceCard,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderTopWidth: isDark ? 1 : 0,
      borderTopColor: colors.border,
      paddingBottom: 28,
    },

    handle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderSubtle,
      alignSelf: "center",
      marginTop: 10,
    },

    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 10,
    },

    headerTitulo: { flexDirection: "row", alignItems: "center", gap: 10 },

    icone: {
      width: 36,
      height: 36,
      borderRadius: 11,
      backgroundColor: colors.surfaceSubtle,
      alignItems: "center",
      justifyContent: "center",
    },

    titulo: { fontSize: 17, fontWeight: "bold", color: colors.text },

    iconBtn: { padding: 7 },

    body: { paddingHorizontal: 20, paddingTop: 8 },

    bloco: { marginBottom: 14 },

    rotulo: { fontSize: 13, color: colors.textSecondary, fontWeight: "600" },

    valor: { fontSize: 14.5, color: colors.text, marginTop: 5, lineHeight: 20 },

    linha: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },

    linhaRotulo: { flexDirection: "row", alignItems: "center", gap: 6 },

    valorLinha: { fontSize: 14, color: colors.text, fontWeight: "600" },

    btnExcluir: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.danger,
      borderRadius: 12,
      paddingVertical: 14,
      marginTop: 20,
    },

    btnExcluirTexto: { color: "#fff", fontSize: 15, fontWeight: "bold" },
  });
