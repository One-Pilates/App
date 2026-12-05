import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { mensagemDeErro } from "@/services/aluno";
import { dataHoraCurta } from "@/services/conflitos";
import { solicitacoesApi, type OpcoesConfirmacao, type Solicitacao } from "@/services/solicitacoes";
import { notify } from "@/utils/notify";

import { tr, useIdioma } from "@/i18n";
type Acao = { id: number; tipo: "confirmar" | "recusar" } | null;

/**
 * Pedidos de aula dos alunos esperando resposta. Confirmar cria a aula (com o professor e a sala sugeridos ou
 * escolhidos); recusar libera o crédito reservado. O aluno é avisado nos dois casos.
 */
export default function SolicitacoesSheet({
  visible,
  pedidos,
  onFechar,
  onAlterado,
}: {
  visible: boolean;
  pedidos: Solicitacao[];
  onFechar: () => void;
  /** Depois de confirmar ou recusar: recarregar pedidos e agenda. */
  onAlterado: () => void;
}) {
  const { colors } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors), [colors]);
  const [acao, setAcao] = useState<Acao>(null);
  const [opcoes, setOpcoes] = useState<OpcoesConfirmacao | null>(null);
  const [professorId, setProfessorId] = useState<number | null>(null);
  const [salaId, setSalaId] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  function fechar() {
    setAcao(null);
    setErro("");
    onFechar();
  }

  async function abrirConfirmar(p: Solicitacao) {
    setAcao({ id: p.id, tipo: "confirmar" });
    setErro("");
    setOpcoes(null);
    setCarregando(true);
    try {
      const o = await solicitacoesApi.opcoes(p.id);
      setOpcoes(o);
      setProfessorId(o.professores[0]?.id ?? null);
      setSalaId(o.salas[0]?.id ?? null);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setCarregando(false);
    }
  }

  function abrirRecusar(p: Solicitacao) {
    setAcao({ id: p.id, tipo: "recusar" });
    setMotivo("");
    setErro("");
  }

  async function concluir() {
    if (!acao) return;
    setEnviando(true);
    setErro("");
    try {
      if (acao.tipo === "confirmar") {
        await solicitacoesApi.confirmar(acao.id, professorId, salaId);
        notify.success(tr("x.aula_criada_o_aluno_foi_avisado"));
      } else {
        await solicitacoesApi.recusar(acao.id, motivo.trim());
        notify.success(tr("x.pedido_recusado_o_aluno_foi_avisado"));
      }
      setAcao(null);
      onAlterado();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={fechar}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.fundo} onPress={fechar} />
        <View style={styles.sheet}>
          <View style={styles.topo}>
            <Text style={styles.titulo}>{tr("x.pedidos_de_aula")}</Text>
            <TouchableOpacity onPress={fechar} accessibilityLabel={tr("x.fechar")} hitSlop={10}>
              <Feather name="x" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
            {pedidos.length === 0 ? <Text style={styles.vazio}>{tr("x.nenhum_pedido_esperando_resposta")}</Text> : null}
            {pedidos.map((p) => {
              const aberto = acao?.id === p.id;
              return (
                <View key={p.id} style={styles.item}>
                  <Text style={styles.nome}>{p.aluno}</Text>
                  <Text style={styles.info}>
                    {p.especialidade} · {dataHoraCurta(p.dataHora)}
                    {p.professor ? ` · prefere ${p.professor}` : ""}
                  </Text>
                  {p.observacao ? <Text style={styles.obs}>“{p.observacao}”</Text> : null}

                  {!aberto ? (
                    <View style={styles.botoes}>
                      <TouchableOpacity style={[styles.botao, styles.recusar]} onPress={() => abrirRecusar(p)}>
                        <Text style={[styles.botaoTexto, { color: colors.danger }]}>{tr("x.recusar")}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.botao, styles.confirmar]} onPress={() => abrirConfirmar(p)}>
                        <Text style={[styles.botaoTexto, { color: "#fff" }]}>{tr("x.confirmar")}</Text>
                      </TouchableOpacity>
                    </View>
                  ) : acao?.tipo === "confirmar" ? (
                    <View style={{ marginTop: 10 }}>
                      {carregando ? (
                        <ActivityIndicator color={colors.primary} />
                      ) : opcoes ? (
                        <>
                          <Text style={styles.rotulo}>{tr("x.professor")}</Text>
                          <Chips
                            itens={opcoes.professores.map((x) => ({ id: x.id, nome: x.nome }))}
                            valor={professorId}
                            onChange={setProfessorId}
                            styles={styles}
                            vazio={tr("x.nenhum_professor_livre_nesse_horario")}
                          />
                          <Text style={styles.rotulo}>{tr("x.sala")}</Text>
                          <Chips
                            itens={opcoes.salas.map((x) => ({ id: x.id, nome: x.nome }))}
                            valor={salaId}
                            onChange={setSalaId}
                            styles={styles}
                            vazio={tr("x.nenhuma_sala_livre_nesse_horario")}
                          />
                        </>
                      ) : null}
                      {erro ? <Text style={styles.erro}>{erro}</Text> : null}
                      <View style={styles.botoes}>
                        <TouchableOpacity style={[styles.botao, styles.recusar]} onPress={() => setAcao(null)}>
                          <Text style={[styles.botaoTexto, { color: colors.textSecondary }]}>{tr("x.voltar")}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.botao, styles.confirmar, (enviando || !professorId || !salaId) && { opacity: 0.5 }]}
                          disabled={enviando || !professorId || !salaId}
                          onPress={concluir}
                        >
                          {enviando ? (
                            <ActivityIndicator color="#fff" />
                          ) : (
                            <Text style={[styles.botaoTexto, { color: "#fff" }]}>{tr("x.criar_aula")}</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <View style={{ marginTop: 10 }}>
                      <Text style={styles.rotulo}>{tr("x.motivo_aluno_vera")}</Text>
                      <TextInput
                        style={styles.input}
                        value={motivo}
                        onChangeText={setMotivo}
                        placeholder={tr("x.ex_nao_temos_professor_nesse_horario")}
                        placeholderTextColor={colors.textMuted}
                        maxLength={300}
                        multiline
                      />
                      {erro ? <Text style={styles.erro}>{erro}</Text> : null}
                      <View style={styles.botoes}>
                        <TouchableOpacity style={[styles.botao, styles.recusar]} onPress={() => setAcao(null)}>
                          <Text style={[styles.botaoTexto, { color: colors.textSecondary }]}>{tr("x.voltar")}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.botao, { backgroundColor: colors.danger }, enviando && { opacity: 0.5 }]}
                          disabled={enviando}
                          onPress={concluir}
                        >
                          {enviando ? (
                            <ActivityIndicator color="#fff" />
                          ) : (
                            <Text style={[styles.botaoTexto, { color: "#fff" }]}>{tr("x.recusar_pedido")}</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Chips({
  itens,
  valor,
  onChange,
  styles,
  vazio,
}: {
  itens: { id: number; nome: string }[];
  valor: number | null;
  onChange: (id: number) => void;
  styles: ReturnType<typeof getStyles>;
  vazio: string;
}) {
  if (!itens.length) return <Text style={styles.erro}>{vazio}</Text>;
  return (
    <View style={styles.chips}>
      {itens.map((i) => {
        const ativo = i.id === valor;
        return (
          <TouchableOpacity key={i.id} style={[styles.chip, ativo && styles.chipAtivo]} onPress={() => onChange(i.id)}>
            <Text style={[styles.chipTexto, ativo && { color: "#fff" }]}>{i.nome}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const getStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    fundo: { flex: 1, backgroundColor: "rgba(0,0,0,.4)" },
    sheet: {
      maxHeight: "82%",
      padding: 18,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      backgroundColor: colors.surfaceCard,
    },
    topo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
    titulo: { color: colors.text, fontSize: 17, fontWeight: "800" },
    vazio: { color: colors.textSecondary, textAlign: "center", paddingVertical: 24 },
    item: {
      padding: 13,
      marginBottom: 10,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    nome: { color: colors.text, fontSize: 15, fontWeight: "800" },
    info: { color: colors.textSecondary, fontSize: 13, marginTop: 3 },
    obs: { color: colors.textSecondary, fontSize: 12.5, fontStyle: "italic", marginTop: 6 },
    botoes: { flexDirection: "row", gap: 10, marginTop: 12 },
    botao: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 11 },
    botaoTexto: { fontWeight: "800", fontSize: 13.5 },
    recusar: { borderWidth: 1, borderColor: colors.borderSubtle },
    confirmar: { backgroundColor: colors.primary },
    rotulo: { color: colors.textSecondary, fontSize: 12, fontWeight: "700", marginTop: 8, marginBottom: 6 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.surfaceCard,
    },
    chipAtivo: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipTexto: { color: colors.text, fontSize: 12.5, fontWeight: "700" },
    input: {
      minHeight: 60,
      padding: 10,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      color: colors.text,
      backgroundColor: colors.surfaceCard,
      textAlignVertical: "top",
    },
    erro: { color: colors.danger, fontSize: 12.5, marginTop: 8 },
  });
