import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { notify } from "@/utils/notify";
import {
  EstudoEvidencia,
  PesquisaEvidenciaResposta,
  SugestaoExercicio,
  linkPermitido,
  pesquisarEvidencias,
  tituloDoEstudo,
  tomDoStatus,
} from "@/services/evidencias";
import { Diagnostico, nomeRegiao, saudeApi } from "@/services/saude";

import { tr, useIdioma } from "@/i18n";
const MAX_REFINAMENTOS = 3;

interface Props {
  visible: boolean;
  alunoId: number | null;
  nomeAluno: string;
  /** Observação da aula, usada como tema junto do diagnóstico. */
  observacao?: string | null;
  especialidadeId?: number | null;
  onFechar: () => void;
}

/**
 * Bottom sheet "Pesquisar evidências" (NF-01): até 5 estudos da PubMed sobre o diagnóstico do
 * aluno, com o resumo e as sugestões de exercícios da IA. Mostra só respostas reais do backend.
 */
export default function EvidenciasSheet({
  visible,
  alunoId,
  nomeAluno,
  observacao,
  especialidadeId,
  onFechar,
}: Props) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const [resultado, setResultado] = useState<PesquisaEvidenciaResposta | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [complemento, setComplemento] = useState("");
  const [refinamentos, setRefinamentos] = useState(0);
  const [salvos, setSalvos] = useState<Record<string, boolean>>({});
  const [salvando, setSalvando] = useState<string | null>(null);
  const [diagnosticos, setDiagnosticos] = useState<Diagnostico[]>([]);

  const pesquisar = useCallback(
    async (textoComplemento: string | null) => {
      setCarregando(true);
      setErro("");
      try {
        const dados = await pesquisarEvidencias({
          alunoId: alunoId ?? null,
          tema: observacao?.trim() || null,
          complemento: textoComplemento,
          especialidadeId: especialidadeId ?? null,
          limite: 5,
        });
        setResultado(dados);
      } catch (e) {
        setResultado(null);
        setErro(e instanceof Error ? e.message : tr("x.nao_foi_possivel_pesquisar_a_base"));
      } finally {
        setCarregando(false);
      }
    },
    [alunoId, observacao, especialidadeId],
  );

  useEffect(() => {
    if (!visible) return;
    setResultado(null);
    setComplemento("");
    setRefinamentos(0);
    setSalvos({});
    setDiagnosticos([]);
    void pesquisar(null);
    if (alunoId) {
      saudeApi
        .diagnosticos(alunoId)
        .then((lista) => setDiagnosticos((lista || []).filter((d) => d.ativo !== false)))
        .catch(() => setDiagnosticos([]));
    }
  }, [visible, alunoId, pesquisar]);

  function refinar() {
    const texto = complemento.trim();
    if (!texto || refinamentos >= MAX_REFINAMENTOS || carregando) return;
    setRefinamentos((n) => n + 1);
    void pesquisar(texto);
  }

  async function salvar(estudo: EstudoEvidencia) {
    if (!alunoId) return;
    setSalvando(estudo.link);
    try {
      await saudeApi.salvarEvidencia(alunoId, estudo);
      setSalvos((s) => ({ ...s, [estudo.link]: true }));
      notify.success(tr("x.estudo_salvo_no_perfil_do_aluno"));
    } catch {
      notify.error(tr("x.nao_foi_possivel_salvar_o_estudo"));
    } finally {
      setSalvando(null);
    }
  }

  function abrir(link: string) {
    if (!linkPermitido(link)) return;
    Linking.openURL(link).catch(() => notify.error(tr("x.nao_foi_possivel_abrir_o_link")));
  }

  const tom = tomDoStatus(resultado?.status);
  const corTom =
    tom === "alerta"
      ? { bg: colors.dangerBg, borda: colors.dangerBorder, texto: colors.danger }
      : tom === "info"
        ? { bg: colors.warningBg, borda: colors.warningBorder, texto: colors.warning }
        : { bg: colors.successBg, borda: colors.successBorder, texto: colors.success };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onFechar}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <TouchableOpacity style={styles.overlayTop} activeOpacity={1} onPress={onFechar} />

        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.flex1}>
              <Text style={styles.selo}>{tr("x.pesquisar_evidencias")}</Text>
              <Text style={styles.subtitulo} numberOfLines={1}>
                {tr("x.estudos_para")} <Text style={styles.negrito}>{nomeAluno}</Text>
              </Text>
            </View>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={onFechar}
              accessibilityLabel={tr("x.fechar_pesquisa_de_evidencias")}
            >
              <Feather name="x" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
            {diagnosticos.length > 0 && (
              <View style={styles.diagnosticos}>
                <Text style={styles.rotulo}>{tr("x.diagnosticos_considerados")}</Text>
                {diagnosticos.map((d) => (
                  <Text key={d.id} style={styles.diagnosticoTexto}>
                    • {d.condicao}
                    {d.regiaoCorporal ? ` (${nomeRegiao(d.regiaoCorporal)})` : ""}
                  </Text>
                ))}
              </View>
            )}

            {carregando && (
              <View style={styles.carregando} accessibilityRole="progressbar">
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.carregandoTexto}>{tr("x.pesquisando_na_base_de_evidencias")}</Text>
              </View>
            )}

            {!carregando && !!erro && (
              <View style={[styles.faixa, { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder }]}>
                <Feather name="alert-triangle" size={16} color={colors.danger} />
                <Text style={[styles.faixaTexto, { color: colors.danger }]}>{erro}</Text>
              </View>
            )}

            {!carregando && !!erro && (
              <TouchableOpacity style={styles.btnTentar} onPress={() => pesquisar(null)}>
                <Feather name="refresh-cw" size={14} color={colors.primary} />
                <Text style={styles.btnTentarTexto}>{tr("x.tentar_de_novo")}</Text>
              </TouchableOpacity>
            )}

            {!carregando && resultado && (
              <>
                {(!!resultado.mensagem || !!resultado.termosUsados) && (
                  <View style={[styles.faixa, { backgroundColor: corTom.bg, borderColor: corTom.borda }]}>
                    <Feather
                      name={tom === "alerta" ? "alert-triangle" : tom === "info" ? "info" : "check-circle"}
                      size={16}
                      color={corTom.texto}
                    />
                    <Text style={[styles.faixaTexto, { color: corTom.texto }]}>
                      {resultado.mensagem}
                      {resultado.termosUsados ? `  Termos usados: ${resultado.termosUsados}` : ""}
                    </Text>
                  </View>
                )}

                {!!resultado.resumoIA && (
                  <View style={styles.secao}>
                    <Text style={styles.secaoTitulo}>{tr("x.resumo")}</Text>
                    <Text style={styles.paragrafo}>{resultado.resumoIA}</Text>
                  </View>
                )}

                {(resultado.estudos?.length ?? 0) > 0 && (
                  <View style={styles.secao}>
                    <Text style={styles.secaoTitulo}>Estudos ({resultado.estudos!.length})</Text>
                    {resultado.estudos!.map((e) => (
                      <EstudoCard
                        key={e.link}
                        estudo={e}
                        styles={styles}
                        colors={colors}
                        onAbrir={() => abrir(e.link)}
                        onSalvar={alunoId ? () => salvar(e) : undefined}
                        salvo={!!salvos[e.link]}
                        salvando={salvando === e.link}
                      />
                    ))}
                  </View>
                )}

                {(resultado.sugestoesExercicios?.length ?? 0) > 0 && (
                  <View style={styles.secao}>
                    <Text style={styles.secaoTitulo}>{tr("x.sugestoes_de_exercicios")}</Text>
                    {resultado.sugestoesExercicios!.map((s, i) => (
                      <SugestaoCard key={`${s.nome}-${i}`} sugestao={s} styles={styles} />
                    ))}
                  </View>
                )}

                {!!resultado.aviso && <Text style={styles.aviso}>{resultado.aviso}</Text>}
              </>
            )}
            <View style={{ height: 16 }} />
          </ScrollView>

          <View style={styles.rodape}>
            {refinamentos >= MAX_REFINAMENTOS ? (
              <Text style={styles.limite}>
                {tr("x.limite_de")} {MAX_REFINAMENTOS} refinamentos atingido para esta consulta.
              </Text>
            ) : (
              <View style={styles.inputLinha}>
                <TextInput
                  style={styles.input}
                  placeholder={tr("x.refine_a_pesquisa_ex_foco_em")}
                  placeholderTextColor={colors.inputPlaceholder}
                  value={complemento}
                  onChangeText={setComplemento}
                  editable={!carregando}
                  onSubmitEditing={refinar}
                  returnKeyType="search"
                />
                <TouchableOpacity
                  style={[styles.btnBuscar, (!complemento.trim() || carregando) && styles.btnDesabilitado]}
                  onPress={refinar}
                  disabled={!complemento.trim() || carregando}
                  accessibilityLabel={tr("x.pesquisar_de_novo")}
                >
                  <Feather name="search" size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function EstudoCard({
  estudo,
  styles,
  colors,
  onAbrir,
  onSalvar,
  salvo,
  salvando,
}: {
  estudo: EstudoEvidencia;
  styles: ReturnType<typeof getStyles>;
  colors: ThemeColors;
  onAbrir: () => void;
  onSalvar?: () => void;
  salvo: boolean;
  salvando: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const resumo = estudo.resumo || "";
  const longo = resumo.length > 220;
  return (
    <View style={styles.card}>
      <View style={styles.cardTopo}>
        <View style={styles.numero}>
          <Text style={styles.numeroTexto}>{estudo.indice}</Text>
        </View>
        <View style={styles.flex1}>
          <Text style={styles.cardTitulo}>{tituloDoEstudo(estudo)}</Text>
          <Text style={styles.cardMeta}>
            {estudo.tipoReferencia || tr("x.estudo")}
            {estudo.ano ? ` · ${estudo.ano}` : ""}
          </Text>
        </View>
      </View>
      {!!resumo && (
        <Text style={styles.paragrafo} numberOfLines={aberto || !longo ? undefined : 4}>
          {resumo}
        </Text>
      )}
      {longo && (
        <TouchableOpacity onPress={() => setAberto((v) => !v)}>
          <Text style={styles.verMais}>{aberto ? tr("x.ver_menos") : tr("x.ver_mais")}</Text>
        </TouchableOpacity>
      )}
      <View style={styles.cardAcoes}>
        <TouchableOpacity
          style={styles.btnAcao}
          onPress={onAbrir}
          accessibilityRole="link"
          accessibilityLabel={`Abrir o estudo ${tituloDoEstudo(estudo)}`}
        >
          <Feather name="external-link" size={14} color={colors.primary} />
          <Text style={styles.btnAcaoTexto}>{tr("x.abrir_estudo")}</Text>
        </TouchableOpacity>
        {onSalvar && (
          <TouchableOpacity
            style={[styles.btnAcao, (salvo || salvando) && styles.btnDesabilitado]}
            onPress={onSalvar}
            disabled={salvo || salvando}
          >
            {salvando ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Feather name="bookmark" size={14} color={colors.primary} />
            )}
            <Text style={styles.btnAcaoTexto}>{salvo ? tr("x.salvo_no_perfil") : tr("x.salvar_no_perfil")}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function SugestaoCard({
  sugestao,
  styles,
}: {
  sugestao: SugestaoExercicio;
  styles: ReturnType<typeof getStyles>;
}) {
  const apoiada = sugestao.estudoApoio !== null && sugestao.estudoApoio !== undefined;
  return (
    <View style={styles.card}>
      <View style={styles.sugestaoTopo}>
        <Text style={[styles.cardTitulo, styles.flex1]}>{sugestao.nome}</Text>
        <View style={[styles.seloSugestao, apoiada ? styles.seloApoiada : styles.seloGeral]}>
          <Text style={[styles.seloSugestaoTexto, apoiada ? styles.seloApoiadaTexto : styles.seloGeralTexto]}>
            {apoiada ? tr("x.apoiado_no_estudo", { v0: sugestao.estudoApoio }) : tr("x.sugestao_da_ia")}
          </Text>
        </View>
      </View>
      {!!sugestao.descricao && <Text style={styles.paragrafo}>{sugestao.descricao}</Text>}
      {!!sugestao.cuidados && (
        <Text style={styles.cuidados}>
          <Text style={styles.negrito}>{tr("x.cuidados")} </Text>
          {sugestao.cuidados}
        </Text>
      )}
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: isDark ? "rgba(0,0,0,0.68)" : "rgba(0,0,0,0.4)",
      justifyContent: "flex-end",
    },
    overlayTop: { flex: 1 },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderTopWidth: isDark ? 1 : 0,
      borderTopColor: colors.border,
      maxHeight: "90%",
      paddingBottom: 16,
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
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    flex1: { flex: 1 },
    selo: { fontSize: 17, fontWeight: "bold", color: colors.primary },
    subtitulo: { fontSize: 12.5, color: colors.textSecondary, marginTop: 2 },
    negrito: { fontWeight: "bold", color: colors.text },
    iconBtn: { padding: 7 },
    body: { paddingHorizontal: 20, paddingTop: 14 },
    diagnosticos: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 12,
      padding: 12,
      marginBottom: 12,
    },
    rotulo: { fontSize: 12, fontWeight: "700", color: colors.textSecondary, marginBottom: 4 },
    diagnosticoTexto: { fontSize: 13, color: colors.text, lineHeight: 19 },
    carregando: { alignItems: "center", paddingVertical: 36, gap: 10 },
    carregandoTexto: { color: colors.textSecondary, fontSize: 13.5 },
    faixa: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      borderWidth: 1,
      borderRadius: 12,
      padding: 12,
      marginBottom: 12,
    },
    faixaTexto: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: "600" },
    btnTentar: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "center",
      gap: 6,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 10,
      backgroundColor: colors.primaryLight,
    },
    btnTentarTexto: { color: colors.primary, fontWeight: "700", fontSize: 13 },
    secao: { marginBottom: 14 },
    secaoTitulo: { fontSize: 14.5, fontWeight: "bold", color: colors.text, marginBottom: 8 },
    paragrafo: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 20 },
    card: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 12,
      marginBottom: 10,
      gap: 6,
    },
    cardTopo: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
    numero: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    numeroTexto: { color: "#fff", fontWeight: "bold", fontSize: 12.5 },
    cardTitulo: { fontSize: 14, fontWeight: "700", color: colors.text },
    cardMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    verMais: { color: colors.primary, fontWeight: "600", fontSize: 12.5 },
    cardAcoes: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
    btnAcao: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderRadius: 9,
      backgroundColor: colors.primaryLight,
    },
    btnAcaoTexto: { color: colors.primary, fontWeight: "700", fontSize: 12.5 },
    btnDesabilitado: { opacity: 0.5 },
    sugestaoTopo: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    seloSugestao: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
    seloApoiada: { backgroundColor: colors.successBg },
    seloGeral: { backgroundColor: colors.warningBg },
    seloSugestaoTexto: { fontSize: 10.5, fontWeight: "bold" },
    seloApoiadaTexto: { color: colors.success },
    seloGeralTexto: { color: colors.warning },
    cuidados: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
    aviso: {
      fontSize: 12,
      color: colors.textMuted,
      fontStyle: "italic",
      textAlign: "center",
      marginTop: 4,
    },
    rodape: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingHorizontal: 16,
      paddingTop: 10,
    },
    limite: { fontSize: 12.5, color: colors.textMuted, textAlign: "center", paddingVertical: 6 },
    inputLinha: { flexDirection: "row", alignItems: "center", gap: 8 },
    input: {
      flex: 1,
      borderWidth: 1.5,
      borderColor: colors.inputBorder,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 13.5,
      color: colors.inputText,
      backgroundColor: colors.inputBg,
    },
    btnBuscar: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
  });
