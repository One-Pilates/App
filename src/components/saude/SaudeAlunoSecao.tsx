import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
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
import { notify } from "@/utils/notify";
import { linkPermitido } from "@/services/evidencias";
import {
  Diagnostico,
  DiagnosticoDados,
  EvidenciaSalva,
  ORIGENS_DIAGNOSTICO,
  OrigemDiagnostico,
  REGIOES_CORPORAIS,
  RegiaoCorporal,
  dataCurta,
  nomeOrigem,
  nomeRegiao,
  saudeApi,
} from "@/services/saude";

interface Props {
  alunoId: number;
  /** A lista de evidências salvas só é liberada pelo backend para administrador e professor. */
  podeVerEvidencias: boolean;
}

const FORM_VAZIO: DiagnosticoDados = {
  condicao: "",
  regiaoCorporal: null,
  origem: null,
  descricao: "",
};

/**
 * Diagnósticos estruturados e evidências salvas do aluno, no perfil visto pela gestão.
 * Dados sensíveis (LGPD): nada é registrado no console.
 */
export default function SaudeAlunoSecao({ alunoId, podeVerEvidencias }: Props) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const [diagnosticos, setDiagnosticos] = useState<Diagnostico[]>([]);
  const [evidencias, setEvidencias] = useState<EvidenciaSalva[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<Diagnostico | null>(null);
  const [form, setForm] = useState<DiagnosticoDados>(FORM_VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [seletor, setSeletor] = useState<"regiao" | "origem" | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro("");
    try {
      const [diags, evs] = await Promise.all([
        saudeApi.diagnosticos(alunoId),
        podeVerEvidencias ? saudeApi.evidencias(alunoId) : Promise.resolve([] as EvidenciaSalva[]),
      ]);
      setDiagnosticos(diags || []);
      setEvidencias(evs || []);
    } catch {
      setErro("Não foi possível carregar os dados de saúde do aluno.");
    } finally {
      setCarregando(false);
    }
  }, [alunoId, podeVerEvidencias]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const ativos = diagnosticos.filter((d) => d.ativo !== false);
  const inativos = diagnosticos.filter((d) => d.ativo === false);

  function abrirNovo() {
    setEditando(null);
    setForm(FORM_VAZIO);
    setFormAberto(true);
  }

  function abrirEdicao(d: Diagnostico) {
    setEditando(d);
    setForm({
      condicao: d.condicao,
      regiaoCorporal: d.regiaoCorporal ?? null,
      origem: d.origem ?? null,
      descricao: d.descricao ?? "",
    });
    setFormAberto(true);
  }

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
      setFormAberto(false);
      carregar();
    } catch {
      notify.error("Não foi possível salvar o diagnóstico.");
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(d: Diagnostico) {
    try {
      await saudeApi.atualizarDiagnostico(alunoId, d.id, { ativo: d.ativo === false });
      carregar();
    } catch {
      notify.error("Não foi possível alterar o diagnóstico.");
    }
  }

  function excluir(d: Diagnostico) {
    Alert.alert("Excluir diagnóstico?", `"${d.condicao}" será removido da ficha do aluno.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          try {
            await saudeApi.excluirDiagnostico(alunoId, d.id);
            notify.success("Diagnóstico excluído.");
            carregar();
          } catch {
            notify.error("Não foi possível excluir o diagnóstico.");
          }
        },
      },
    ]);
  }

  function removerEvidencia(e: EvidenciaSalva) {
    Alert.alert("Remover estudo salvo?", "O estudo deixa de aparecer na ficha do aluno.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          try {
            await saudeApi.removerEvidencia(alunoId, e.id);
            carregar();
          } catch {
            notify.error("Não foi possível remover o estudo.");
          }
        },
      },
    ]);
  }

  function abrirLink(link: string) {
    if (!linkPermitido(link)) return;
    Linking.openURL(link).catch(() => notify.error("Não foi possível abrir o link."));
  }

  function renderDiagnostico(d: Diagnostico) {
    const inativo = d.ativo === false;
    const detalhes = [nomeRegiao(d.regiaoCorporal), nomeOrigem(d.origem)].filter(Boolean).join(" · ");
    const registro = [d.registradoPor, dataCurta(d.dataRegistro)].filter(Boolean).join(" em ");
    return (
      <View key={d.id} style={[styles.item, inativo && styles.itemInativo]}>
        <View style={styles.itemTopo}>
          <Text style={[styles.itemTitulo, styles.flex1]}>{d.condicao}</Text>
          {inativo && (
            <View style={styles.seloInativo}>
              <Text style={styles.seloInativoTexto}>Resolvido</Text>
            </View>
          )}
        </View>
        {!!detalhes && <Text style={styles.itemMeta}>{detalhes}</Text>}
        {!!d.descricao && <Text style={styles.itemTexto}>{d.descricao}</Text>}
        {!!registro && <Text style={styles.itemRodape}>Registrado por {registro}</Text>}
        <View style={styles.acoes}>
          <TouchableOpacity style={styles.acao} onPress={() => abrirEdicao(d)}>
            <Feather name="edit-2" size={13} color={colors.primary} />
            <Text style={styles.acaoTexto}>Editar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.acao} onPress={() => alternarAtivo(d)}>
            <Feather name={inativo ? "rotate-ccw" : "check-circle"} size={13} color={colors.primary} />
            <Text style={styles.acaoTexto}>{inativo ? "Reativar" : "Marcar resolvido"}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.acaoPerigo} onPress={() => excluir(d)}>
            <Feather name="trash-2" size={13} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <>
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Feather name="clipboard" size={18} color={colors.primary} />
          <Text style={[styles.cardTitle, styles.flex1]}>Diagnósticos</Text>
          <TouchableOpacity style={styles.btnNovo} onPress={abrirNovo} accessibilityLabel="Novo diagnóstico">
            <Feather name="plus" size={14} color="#fff" />
            <Text style={styles.btnNovoTexto}>Novo</Text>
          </TouchableOpacity>
        </View>

        {carregando ? (
          <ActivityIndicator color={colors.primary} style={{ paddingVertical: 12 }} />
        ) : erro ? (
          <TouchableOpacity onPress={carregar}>
            <Text style={styles.erro}>{erro} Toque para tentar de novo.</Text>
          </TouchableOpacity>
        ) : diagnosticos.length === 0 ? (
          <Text style={styles.vazio}>Nenhum diagnóstico registrado.</Text>
        ) : (
          <>
            {ativos.map(renderDiagnostico)}
            {inativos.length > 0 && <Text style={styles.subtitulo}>Histórico</Text>}
            {inativos.map(renderDiagnostico)}
          </>
        )}
      </View>

      {podeVerEvidencias && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Feather name="bookmark" size={18} color={colors.primary} />
            <Text style={styles.cardTitle}>Evidências salvas</Text>
          </View>
          {carregando ? (
            <ActivityIndicator color={colors.primary} style={{ paddingVertical: 12 }} />
          ) : evidencias.length === 0 ? (
            <Text style={styles.vazio}>
              Nenhum estudo salvo. O professor salva estudos pela pesquisa de evidências, na agenda.
            </Text>
          ) : (
            evidencias.map((e) => (
              <View key={e.id} style={styles.item}>
                <Text style={styles.itemTitulo}>{e.titulo}</Text>
                <Text style={styles.itemMeta}>
                  {[e.tipoReferencia, e.ano].filter(Boolean).join(" · ")}
                </Text>
                {!!e.nota && <Text style={styles.itemTexto}>{e.nota}</Text>}
                <Text style={styles.itemRodape}>
                  Salvo por {[e.salvoPor, dataCurta(e.salvoEm)].filter(Boolean).join(" em ")}
                </Text>
                <View style={styles.acoes}>
                  <TouchableOpacity
                    style={styles.acao}
                    onPress={() => abrirLink(e.link)}
                    accessibilityRole="link"
                    accessibilityLabel={`Abrir o estudo ${e.titulo}`}
                  >
                    <Feather name="external-link" size={13} color={colors.primary} />
                    <Text style={styles.acaoTexto}>Abrir estudo</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.acaoPerigo} onPress={() => removerEvidencia(e)}>
                    <Feather name="trash-2" size={13} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      )}

      <Modal
        visible={formAberto}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setFormAberto(false)}
      >
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <TouchableOpacity style={styles.flex1} activeOpacity={1} onPress={() => setFormAberto(false)} />
          <View style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitulo}>{editando ? "Editar diagnóstico" : "Novo diagnóstico"}</Text>
              <TouchableOpacity onPress={() => setFormAberto(false)} style={{ padding: 6 }}>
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
    </>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    flex1: { flex: 1 },
    card: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 20,
      marginBottom: 16,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 8,
      elevation: 2,
      borderWidth: isDark ? 1 : 0,
      borderColor: colors.border,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 12,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    cardTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginLeft: 8 },
    btnNovo: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.primary,
      borderRadius: 9,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    btnNovoTexto: { color: "#fff", fontWeight: "700", fontSize: 12.5 },
    vazio: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
    erro: { fontSize: 13.5, color: colors.danger, lineHeight: 20 },
    subtitulo: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textMuted,
      textTransform: "uppercase",
      marginTop: 6,
      marginBottom: 8,
    },
    item: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 12,
      padding: 12,
      marginBottom: 10,
      gap: 3,
    },
    itemInativo: { opacity: 0.65 },
    itemTopo: { flexDirection: "row", alignItems: "center", gap: 8 },
    itemTitulo: { fontSize: 14.5, fontWeight: "700", color: colors.text },
    itemMeta: { fontSize: 12.5, color: colors.primary, fontWeight: "600" },
    itemTexto: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 19 },
    itemRodape: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
    seloInativo: {
      backgroundColor: colors.successBg,
      borderRadius: 7,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    seloInativoTexto: { fontSize: 10.5, fontWeight: "bold", color: colors.success },
    acoes: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
    acao: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: colors.primaryLight,
    },
    acaoTexto: { color: colors.primary, fontWeight: "700", fontSize: 12 },
    acaoPerigo: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: colors.dangerBg,
    },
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
    btnSalvar: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
      marginTop: 20,
    },
    btnSalvarTexto: { color: "#fff", fontSize: 15, fontWeight: "bold" },
  });
