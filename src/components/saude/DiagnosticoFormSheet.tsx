import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";
import SelectSheet from "@/components/agenda/SelectSheet";
import AnexosDiagnostico from "@/components/saude/AnexosDiagnostico";
import { notify } from "@/utils/notify";
import {
  Diagnostico,
  DiagnosticoDados,
  ORIGENS_DIAGNOSTICO,
  OrigemDiagnostico,
  REGIOES_CORPORAIS,
  RegiaoCorporal,
  nomeOrigem,
  nomeRegiao,
  saudeApi,
} from "@/services/saude";

const FORM_VAZIO: DiagnosticoDados = {
  condicao: "",
  regiaoCorporal: null,
  origem: null,
  descricao: "",
};

interface Props {
  visible: boolean;
  alunoId: number;
  /** null cria um diagnóstico novo. */
  editando?: Diagnostico | null;
  onFechar: () => void;
  onSalvo: () => void;
}

/**
 * Formulário de diagnóstico (novo ou edição), usado no perfil do aluno e no modal da aula.
 * Dado sensível (LGPD): nada é registrado no console; o backend confere quem pode gravar.
 */
export default function DiagnosticoFormSheet({ visible, alunoId, editando = null, onFechar, onSalvo }: Props) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const [form, setForm] = useState<DiagnosticoDados>(FORM_VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [seletor, setSeletor] = useState<"regiao" | "origem" | null>(null);

  useEffect(() => {
    if (!visible) return;
    setForm(
      editando
        ? {
            condicao: editando.condicao,
            regiaoCorporal: editando.regiaoCorporal ?? null,
            origem: editando.origem ?? null,
            descricao: editando.descricao ?? "",
          }
        : FORM_VAZIO,
    );
  }, [visible, editando]);

  async function salvar() {
    const condicao = form.condicao.trim();
    if (!condicao) {
      notify.error("Informe a condição.");
      return;
    }
    setSalvando(true);
    const dados: DiagnosticoDados = {
      condicao,
      regiaoCorporal: form.regiaoCorporal || null,
      origem: form.origem || null,
      descricao: form.descricao?.trim() || null,
    };
    try {
      if (editando) {
        await saudeApi.atualizarDiagnostico(alunoId, editando.id, dados);
        notify.success("Diagnóstico atualizado.");
      } else {
        await saudeApi.criarDiagnostico(alunoId, { ...dados, ativo: true });
        notify.success("Diagnóstico registrado.");
      }
      onSalvo();
    } catch {
      notify.error("Não foi possível salvar o diagnóstico.");
    } finally {
      setSalvando(false);
    }
  }

  return (
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => onFechar()}
      >
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <TouchableOpacity style={styles.flex1} activeOpacity={1} onPress={() => onFechar()} />
          <View style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitulo}>{editando ? "Editar diagnóstico" : "Novo diagnóstico"}</Text>
              <TouchableOpacity onPress={() => onFechar()} style={{ padding: 6 }}>
                <Feather name="x" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.sheetBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.rotulo}>Condição *</Text>
              <TextInput
                style={styles.input}
                value={form.condicao}
                onChangeText={(v) => setForm((f) => ({ ...f, condicao: v }))}
                placeholder="Ex.: Lombalgia crônica"
                placeholderTextColor={colors.inputPlaceholder}
                maxLength={200}
              />

              <Text style={styles.rotulo}>Região do corpo</Text>
              <TouchableOpacity style={styles.input} onPress={() => setSeletor("regiao")}>
                <Text style={form.regiaoCorporal ? styles.inputTexto : styles.placeholder}>
                  {nomeRegiao(form.regiaoCorporal) || "Selecionar"}
                </Text>
              </TouchableOpacity>

              <Text style={styles.rotulo}>Origem</Text>
              <TouchableOpacity style={styles.input} onPress={() => setSeletor("origem")}>
                <Text style={form.origem ? styles.inputTexto : styles.placeholder}>
                  {nomeOrigem(form.origem) || "Selecionar"}
                </Text>
              </TouchableOpacity>

              <Text style={styles.rotulo}>Descrição</Text>
              <TextInput
                style={[styles.input, styles.inputMultilinha]}
                value={form.descricao ?? ""}
                onChangeText={(v) => setForm((f) => ({ ...f, descricao: v }))}
                placeholder="Detalhes clínicos relevantes para a aula"
                placeholderTextColor={colors.inputPlaceholder}
                multiline
                textAlignVertical="top"
                maxLength={4000}
              />

              {editando ? (
                <AnexosDiagnostico alunoId={alunoId} diagnosticoId={editando.id} />
              ) : (
                <Text style={styles.dica}>
                  Depois de salvar, abra o diagnóstico para anexar exames e laudos (foto ou PDF).
                </Text>
              )}

              <TouchableOpacity
                style={[styles.btnSalvar, salvando && { opacity: 0.6 }]}
                onPress={salvar}
                disabled={salvando}
              >
                {salvando ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.btnSalvarTexto}>Salvar</Text>
                )}
              </TouchableOpacity>
              <View style={{ height: 24 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>

        <SelectSheet
          visible={seletor === "regiao"}
          titulo="Região do corpo"
          opcoes={REGIOES_CORPORAIS.map(([value, label]) => ({ value, label }))}
          valor={form.regiaoCorporal || ""}
          onSelecionar={(v) => setForm((f) => ({ ...f, regiaoCorporal: v as RegiaoCorporal }))}
          onFechar={() => setSeletor(null)}
        />
        <SelectSheet
          visible={seletor === "origem"}
          titulo="Origem"
          opcoes={ORIGENS_DIAGNOSTICO.map(([value, label]) => ({ value, label }))}
          valor={form.origem || ""}
          onSelecionar={(v) => setForm((f) => ({ ...f, origem: v as OrigemDiagnostico }))}
          onFechar={() => setSeletor(null)}
        />
      </Modal>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    flex1: { flex: 1 },
    overlay: {
      flex: 1,
      backgroundColor: isDark ? "rgba(0,0,0,0.68)" : "rgba(0,0,0,0.4)",
      justifyContent: "flex-end",
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderTopWidth: isDark ? 1 : 0,
      borderTopColor: colors.border,
      maxHeight: "88%",
    },
    handle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderSubtle,
      alignSelf: "center",
      marginTop: 10,
    },
    sheetHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 10,
    },
    sheetTitulo: { fontSize: 17, fontWeight: "bold", color: colors.text },
    sheetBody: { paddingHorizontal: 20 },
    rotulo: { fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginTop: 12, marginBottom: 6 },
    input: {
      borderWidth: 1.5,
      borderColor: colors.inputBorder,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 12,
      fontSize: 14,
      color: colors.inputText,
      backgroundColor: colors.inputBg,
    },
    inputMultilinha: { minHeight: 90 },
    inputTexto: { fontSize: 14, color: colors.inputText },
    placeholder: { fontSize: 14, color: colors.inputPlaceholder },
    dica: { fontSize: 12, color: colors.textMuted, marginTop: 14 },
    btnSalvar: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
      marginTop: 20,
    },
    btnSalvarTexto: { color: "#fff", fontSize: 15, fontWeight: "bold" },
  });
