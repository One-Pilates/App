import FotoOuIniciais from "@/components/FotoOuIniciais";
import { Diagnostico, nomeRegiao, saudeApi } from "@/services/saude";
import { useEffect, useState, useMemo } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import api from "@/services/api";
import { notify } from "@/utils/notify";
import { Agendamento, AlunoAgendamento } from "@/types/agenda";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import EvidenciasSheet from "@/components/evidencias/EvidenciasSheet";
import AlertaAusencia from "@/components/agenda/AlertaAusencia";
import HistoricoAulaLista from "@/components/agenda/HistoricoAulaLista";
import DiagnosticoFormSheet from "@/components/saude/DiagnosticoFormSheet";
import {
  getColorForEspecialidade,
  horaDeDataHora,
  somarHoras,
  formatarDataExtensa,
  diaDeDataHora,
} from "@/utils/utils";

import { tr, useIdioma } from "@/i18n";
interface Props {
  visible: boolean;
  agendamento: Agendamento | null;
  podeEditar: boolean;
  onFechar: () => void;
  onEditar: () => void;
  onAlterado: () => void;
}

const CORES_AVATAR = [
  "#f77433",
  "#3b82f6",
  "#10b981",
  "#ef4444",
  "#8b5cf6",
  "#f59e0b",
];

function iniciais(nome?: string): string {
  if (!nome) return "UA";
  const partes = nome.trim().split(" ");
  if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function corAvatar(nome?: string): string {
  return CORES_AVATAR[(nome ? nome.charCodeAt(0) : 0) % CORES_AVATAR.length];
}

export default function AulaSheet({
  visible,
  agendamento,
  podeEditar,
  onFechar,
  onEditar,
  onAlterado,
}: Props) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const [aba, setAba] = useState<"informacoes" | "alunos">("informacoes");
  const [observacoes, setObservacoes] = useState<Record<number, string>>({});
  const [expandido, setExpandido] = useState<Record<number, boolean>>({});
  const [editandoObs, setEditandoObs] = useState<Record<number, string>>({});
  const [salvandoObs, setSalvandoObs] = useState<number | null>(null);
  const [pesquisa, setPesquisa] = useState<AlunoAgendamento | null>(null);
  // aluno que está recebendo um diagnóstico novo pelo botão "+ Novo"
  const [novoDiagnostico, setNovoDiagnostico] = useState<AlunoAgendamento | null>(null);
  // diagnósticos (dado de saúde): carregados só ao abrir o aluno; o backend confere quem pode ver
  const [diagnosticos, setDiagnosticos] = useState<Record<number, Diagnostico[] | "carregando" | "erro" | "sem-acesso">>({});

  // A pesquisa de evidências usa dados de saúde: o backend só libera para professor e admin
  const { user } = useAuth();
  const perfil = (user?.role || "").toUpperCase();
  const podePesquisar = perfil === "PROFESSOR" || perfil === "ADMINISTRADOR";
  const ehGestao = perfil === "SECRETARIA" || perfil === "ADMINISTRADOR";

  useEffect(() => {
    if (!agendamento?.alunos) return;
    const mapa: Record<number, string> = {};
    agendamento.alunos.forEach((a) => {
      mapa[a.id] = a.observacao || "";
    });
    setObservacoes(mapa);
    setExpandido({});
    setEditandoObs({});
    setDiagnosticos({});
  }, [agendamento]);

  async function carregarDiagnosticos(alunoId: number, forcar = false) {
    if (!forcar && diagnosticos[alunoId] && diagnosticos[alunoId] !== "erro") return;
    setDiagnosticos((prev) => ({ ...prev, [alunoId]: "carregando" }));
    try {
      const lista = await saudeApi.diagnosticos(alunoId);
      setDiagnosticos((prev) => ({ ...prev, [alunoId]: lista.filter((d) => d.ativo !== false) }));
    } catch (e: any) {
      const status = e?.response?.status;
      setDiagnosticos((prev) => ({ ...prev, [alunoId]: status === 403 ? "sem-acesso" : "erro" }));
    }
  }

  useEffect(() => {
    if (visible) setAba("informacoes");
  }, [visible]);

  if (!agendamento) return null;

  const { backgroundColor } = getColorForEspecialidade(
    agendamento.especialidade,
  );
  const inicio = horaDeDataHora(agendamento.dataHora);
  const alunos: AlunoAgendamento[] = agendamento.alunos || [];

  async function salvarObservacao(alunoId: number) {
    const texto = editandoObs[alunoId] ?? "";
    setSalvandoObs(alunoId);

    try {
      await api.patch(
        `api/agendamentos/${agendamento!.id}/alunos/${alunoId}/observacao`,
        {
          observacao: texto || null,
        },
      );

      setObservacoes((prev) => ({ ...prev, [alunoId]: texto }));
      setEditandoObs((prev) => {
        const next = { ...prev };
        delete next[alunoId];
        return next;
      });
      notify.success(tr("x.observacao_salva"));
    } catch (error) {
      console.warn("Aviso ao salvar observação:", error);
      notify.error(tr("x.erro_ao_salvar_observacao"));
    } finally {
      setSalvandoObs(null);
    }
  }

  function excluirAula() {
    Alert.alert(
      tr("x.deletar_aula"),
      tr("x.tem_certeza_que_deseja_deletar_esta"),
      [
        { text: tr("x.cancelar"), style: "cancel" },
        {
          text: tr("x.sim_deletar"),
          style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`api/agendamentos/${agendamento!.id}`);
              notify.success(tr("x.aula_deletada_com_sucesso"));
              onFechar();
              onAlterado();
            } catch (error) {
              console.warn("Aviso ao deletar aula:", error);
              notify.error(tr("x.nao_foi_possivel_deletar_a_aula"));
            }
          },
        },
      ],
    );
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
              <View style={[styles.especialidadeDot, { backgroundColor }]} />

              <View style={styles.flex1}>
                <Text
                  style={[styles.titulo, { color: backgroundColor }]}
                  numberOfLines={1}
                >
                  {agendamento.especialidade}
                </Text>

                <Text style={styles.subtitulo}>
                  {formatarDataExtensa(diaDeDataHora(agendamento.dataHora))} ·{" "}
                  {inicio}h
                </Text>
              </View>
            </View>

            <View style={styles.headerAcoes}>
              {podeEditar && (
                <TouchableOpacity
                  style={styles.iconBtnPerigo}
                  onPress={excluirAula}
                >
                  <Feather name="trash-2" size={18} color={colors.danger} />
                </TouchableOpacity>
              )}

              <TouchableOpacity style={styles.iconBtn} onPress={onFechar}>
                <Feather name="x" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.abas}>
            <TouchableOpacity
              style={[
                styles.aba,
                aba === "informacoes" && {
                  borderBottomColor: backgroundColor || colors.primary,
                },
              ]}
              onPress={() => setAba("informacoes")}
            >
              <Text
                style={[
                  styles.abaTexto,
                  aba === "informacoes" && {
                    color: backgroundColor || colors.primary,
                    fontWeight: "bold",
                  },
                ]}
              >
                {tr("x.informacoes")}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.aba,
                aba === "alunos" && {
                  borderBottomColor: backgroundColor || colors.primary,
                },
              ]}
              onPress={() => setAba("alunos")}
            >
              <Text
                style={[
                  styles.abaTexto,
                  aba === "alunos" && {
                    color: backgroundColor || colors.primary,
                    fontWeight: "bold",
                  },
                ]}
              >
                Alunos ({alunos.length})
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
            {aba === "informacoes" ? (
              <>
                {agendamento.conflitoAusencia ? (
                  <AlertaAusencia
                    conflito={agendamento.conflitoAusencia}
                    podeGerenciar={podeEditar && ehGestao}
                    onResolvido={() => {
                      onFechar();
                      onAlterado();
                    }}
                  />
                ) : null}

                <Linha
                  styles={styles}
                  colors={colors}
                  icone="user"
                  rotulo={tr("x.professor")}
                  valor={
                    agendamento.professorNome ||
                    agendamento.professor ||
                    tr("x.nao_informado")
                  }
                />

                <Linha
                  styles={styles}
                  colors={colors}
                  icone="clock"
                  rotulo={tr("x.horario")}
                  valor={tr("x.h_as_h", { v0: inicio, v1: somarHoras(inicio, 1) })}
                />

                <Linha
                  styles={styles}
                  colors={colors}
                  icone="map-pin"
                  rotulo={tr("x.sala")}
                  valor={
                    agendamento.salaNome || agendamento.sala || tr("x.nao_informada")
                  }
                />

                <Linha
                  styles={styles}
                  colors={colors}
                  icone="hash"
                  rotulo={tr("x.especialidade")}
                  valor={agendamento.especialidade}
                />

                {podeEditar && (
                  <TouchableOpacity
                    style={[styles.btnEditar, { backgroundColor }]}
                    onPress={onEditar}
                  >
                    <Feather name="edit-2" size={16} color="#fff" />
                    <Text style={styles.btnEditarTexto}>{tr("x.editar_aula")}</Text>
                  </TouchableOpacity>
                )}

                <HistoricoAulaLista agendamentoId={agendamento.id} versao={agendamento} />
              </>
            ) : alunos.length === 0 ? (
              <View style={styles.vazio}>
                <Feather name="users" size={28} color={colors.textMuted} />
                <Text style={styles.vazioTexto}>{tr("x.nenhum_aluno_nesta_aula")}</Text>
              </View>
            ) : (
              alunos.map((aluno) => {
                const aberto = expandido[aluno.id];
                const editando = editandoObs[aluno.id] !== undefined;
                const obs = observacoes[aluno.id] || "";

                return (
                  <View key={aluno.id} style={styles.alunoWrapper}>
                    <View style={styles.alunoCard}>
                      <FotoOuIniciais
                        foto={aluno.foto}
                        style={[
                          styles.avatar,
                          { backgroundColor: corAvatar(aluno.nome) },
                        ]}
                      >
                        <Text style={styles.avatarTexto}>
                          {iniciais(aluno.nome)}
                        </Text>
                      </FotoOuIniciais>

                      <View style={styles.flex1}>
                        <Text style={styles.alunoNome} numberOfLines={1}>
                          {aluno.nome}
                        </Text>

                        {aluno.alunoComLimitacoesFisicas && (
                          <View style={styles.tagPcd}>
                            <Feather
                              name="alert-triangle"
                              size={10}
                              color={isDark ? "#fbbf24" : "#b45309"}
                            />
                            <Text style={styles.tagPcdTexto}>PCD</Text>
                          </View>
                        )}
                      </View>

                      <TouchableOpacity
                        style={styles.iconBtn}
                        onPress={() => {
                          if (!aberto) void carregarDiagnosticos(aluno.id);
                          setExpandido((prev) => ({
                            ...prev,
                            [aluno.id]: !aberto,
                          }));
                        }}
                        accessibilityLabel={aberto ? tr("x.ocultar_informacoes_de", { v0: aluno.nome }) : tr("x.ver_informacoes_de", { v0: aluno.nome })}
                      >
                        <Feather
                          name={aberto ? "eye-off" : "eye"}
                          size={17}
                          color={colors.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>

                    {aberto && (
                      <View style={styles.obsBox}>
                        <DiagnosticosAluno
                          estado={diagnosticos[aluno.id]}
                          onTentar={() => carregarDiagnosticos(aluno.id)}
                          onNovo={() => setNovoDiagnostico(aluno)}
                          styles={styles}
                          cor={backgroundColor}
                        />
                        {editando ? (
                          <>
                            <TextInput
                              style={styles.obsInput}
                              value={editandoObs[aluno.id]}
                              onChangeText={(v) =>
                                setEditandoObs((prev) => ({
                                  ...prev,
                                  [aluno.id]: v,
                                }))
                              }
                              placeholder={tr("x.observacao_sobre_o_aluno")}
                              placeholderTextColor={colors.inputPlaceholder}
                              multiline
                              textAlignVertical="top"
                            />

                            <View style={styles.obsAcoes}>
                              <TouchableOpacity
                                style={styles.obsBtnCancelar}
                                onPress={() =>
                                  setEditandoObs((prev) => {
                                    const next = { ...prev };
                                    delete next[aluno.id];
                                    return next;
                                  })
                                }
                              >
                                <Text style={styles.obsBtnCancelarTexto}>
                                  {tr("x.cancelar")}
                                </Text>
                              </TouchableOpacity>

                              <TouchableOpacity
                                style={[
                                  styles.obsBtnSalvar,
                                  { backgroundColor },
                                ]}
                                onPress={() => salvarObservacao(aluno.id)}
                                disabled={salvandoObs === aluno.id}
                              >
                                {salvandoObs === aluno.id ? (
                                  <ActivityIndicator
                                    color="#fff"
                                    size="small"
                                  />
                                ) : (
                                  <Text style={styles.obsBtnSalvarTexto}>
                                    {tr("x.salvar")}
                                  </Text>
                                )}
                              </TouchableOpacity>
                            </View>
                          </>
                        ) : (
                          <View style={styles.obsLeitura}>
                            <Text style={styles.obsTexto}>
                              {obs || tr("x.sem_observacoes")}
                            </Text>

                            <TouchableOpacity
                              style={styles.iconBtn}
                              onPress={() =>
                                setEditandoObs((prev) => ({
                                  ...prev,
                                  [aluno.id]: obs,
                                }))
                              }
                            >
                              <Feather
                                name="edit-2"
                                size={15}
                                color={backgroundColor}
                              />
                            </TouchableOpacity>
                          </View>
                        )}

                        {podePesquisar && !editando && (
                          <TouchableOpacity
                            style={styles.btnEvidencias}
                            onPress={() => setPesquisa(aluno)}
                            accessibilityLabel={tr("x.pesquisar_evidencias_para", { v0: aluno.nome })}
                          >
                            <Text style={styles.btnEvidenciasTexto}>{tr("x.pesquisar_evidencias")}</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>

      <EvidenciasSheet
        visible={!!pesquisa}
        alunoId={pesquisa?.id ?? null}
        nomeAluno={pesquisa?.nome || ""}
        observacao={pesquisa ? observacoes[pesquisa.id] : null}
        especialidadeId={agendamento.especialidadeId ?? null}
        onFechar={() => setPesquisa(null)}
      />

      <DiagnosticoFormSheet
        visible={!!novoDiagnostico}
        alunoId={novoDiagnostico?.id ?? 0}
        onFechar={() => setNovoDiagnostico(null)}
        onSalvo={() => {
          const id = novoDiagnostico?.id;
          setNovoDiagnostico(null);
          if (id) void carregarDiagnosticos(id, true);
        }}
      />
    </Modal>
  );
}

function Linha({
  styles,
  colors,
  icone,
  rotulo,
  valor,
}: {
  styles: any;
  colors: ThemeColors;
  icone: keyof typeof Feather.glyphMap;
  rotulo: string;
  valor: string;
}) {
  return (
    <View style={styles.linha}>
      <View style={styles.linhaRotulo}>
        <Feather name={icone} size={14} color={colors.textSecondary} />
        <Text style={styles.linhaRotuloTexto}>{rotulo}</Text>
      </View>

      <Text style={styles.linhaValor} numberOfLines={2}>
        {valor}
      </Text>
    </View>
  );
}

/** Bloco "Diagnósticos" dentro do card do aluno (aberto pelo ícone de olho). */
function DiagnosticosAluno({
  estado,
  onTentar,
  onNovo,
  styles,
  cor,
}: {
  estado: Diagnostico[] | "carregando" | "erro" | "sem-acesso" | undefined;
  onTentar: () => void;
  /** Abre o formulário de diagnóstico; quem não pode ver os dados de saúde nem chega a ver o bloco. */
  onNovo: () => void;
  styles: ReturnType<typeof getStyles>;
  cor: string;
}) {
  if (estado === undefined || estado === "sem-acesso") return null;
  return (
    <View style={styles.diagBox}>
      <View style={styles.diagTopo}>
        <Text style={styles.diagRotulo}>{tr("x.diagnosticos")}</Text>
        <TouchableOpacity
          style={[styles.diagNovo, { backgroundColor: cor }]}
          onPress={onNovo}
          accessibilityLabel={tr("x.novo_diagnostico")}
        >
          <Feather name="plus" size={13} color="#fff" />
          <Text style={styles.diagNovoTexto}>{tr("x.novo")}</Text>
        </TouchableOpacity>
      </View>
      {estado === "carregando" ? (
        <ActivityIndicator size="small" color={cor} style={{ alignSelf: "flex-start" }} />
      ) : estado === "erro" ? (
        <TouchableOpacity onPress={onTentar}>
          <Text style={styles.diagTexto}>{tr("x.nao_foi_possivel_carregar_toque_para")}</Text>
        </TouchableOpacity>
      ) : estado.length === 0 ? (
        <Text style={styles.diagTexto}>{tr("x.nenhum_diagnostico_registrado")}</Text>
      ) : (
        estado.map((d) => (
          <Text key={d.id} style={styles.diagTexto}>
            • {d.condicao}
            {d.regiaoCorporal ? ` (${nomeRegiao(d.regiaoCorporal)})` : ""}
            {d.descricao ? ` — ${d.descricao}` : ""}
          </Text>
        ))
      )}
    </View>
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
      maxHeight: "85%",
      paddingBottom: 24,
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
    },

    headerTitulo: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },

    especialidadeDot: { width: 10, height: 36, borderRadius: 5 },

    flex1: { flex: 1 },

    titulo: { fontSize: 18, fontWeight: "bold" },

    subtitulo: { fontSize: 12.5, color: colors.textSecondary, marginTop: 2 },

    headerAcoes: { flexDirection: "row", alignItems: "center", gap: 6 },

    iconBtn: { padding: 7 },

    iconBtnPerigo: {
      padding: 7,
      borderRadius: 10,
      backgroundColor: colors.dangerBg,
    },

    abas: {
      flexDirection: "row",
      paddingHorizontal: 20,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    aba: {
      paddingVertical: 11,
      paddingHorizontal: 4,
      marginRight: 22,
      borderBottomWidth: 2,
      borderBottomColor: "transparent",
    },

    abaTexto: { fontSize: 14, color: colors.textSecondary, fontWeight: "600" },

    body: { paddingHorizontal: 20, paddingTop: 16 },

    linha: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 12,
    },

    linhaRotulo: { flexDirection: "row", alignItems: "center", gap: 6 },

    linhaRotuloTexto: { fontSize: 13, color: colors.textSecondary, fontWeight: "600" },

    linhaValor: {
      flex: 1,
      fontSize: 14,
      color: colors.text,
      fontWeight: "600",
      textAlign: "right",
    },

    btnEditar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 12,
      paddingVertical: 14,
      marginTop: 20,
    },

    btnEditarTexto: { color: "#fff", fontSize: 15, fontWeight: "bold" },

    vazio: { alignItems: "center", paddingVertical: 40, gap: 10 },

    vazioTexto: { color: colors.textMuted, fontSize: 14 },

    alunoWrapper: { marginBottom: 10 },

    alunoCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },

    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },

    avatarTexto: { color: "#fff", fontWeight: "bold", fontSize: 14 },

    alunoNome: { fontSize: 14.5, fontWeight: "600", color: colors.text },

    tagPcd: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 3,
      backgroundColor: isDark ? "rgba(245, 158, 11, 0.2)" : "#fef3c7",
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 7,
      marginTop: 4,
    },

    tagPcdTexto: {
      fontSize: 10,
      color: isDark ? "#fbbf24" : "#b45309",
      fontWeight: "bold",
    },

    obsBox: {
      backgroundColor: colors.surfaceCard,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 12,
      marginTop: 6,
      marginHorizontal: 6,
    },

    obsLeitura: { flexDirection: "row", alignItems: "flex-start", gap: 8 },

    obsTexto: { flex: 1, fontSize: 13.5, color: colors.textSecondary, lineHeight: 19 },

    diagBox: {
      marginBottom: 10,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 3,
    },

    diagRotulo: { fontSize: 12, fontWeight: "700", color: colors.textMuted, marginBottom: 2 },
    diagTopo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
    diagNovo: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      borderRadius: 8,
      paddingHorizontal: 9,
      paddingVertical: 4,
    },
    diagNovoTexto: { color: "#fff", fontWeight: "700", fontSize: 12 },

    diagTexto: { fontSize: 13.5, color: colors.text, lineHeight: 19 },

    obsInput: {
      borderWidth: 1.5,
      borderColor: colors.inputBorder,
      borderRadius: 10,
      padding: 10,
      fontSize: 14,
      color: colors.inputText,
      minHeight: 70,
      backgroundColor: colors.inputBg,
    },

    obsAcoes: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 8,
      marginTop: 8,
    },

    obsBtnCancelar: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 9,
      backgroundColor: colors.surfaceSubtle,
    },

    obsBtnCancelarTexto: { color: colors.textSecondary, fontWeight: "600", fontSize: 13 },

    obsBtnSalvar: {
      paddingHorizontal: 18,
      paddingVertical: 8,
      borderRadius: 9,
      minWidth: 74,
      alignItems: "center",
    },

    obsBtnSalvarTexto: { color: "#fff", fontWeight: "bold", fontSize: 13 },

    btnEvidencias: {
      alignSelf: "flex-start",
      marginTop: 10,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 9,
      backgroundColor: colors.primaryLight,
    },

    btnEvidenciasTexto: { color: colors.primary, fontWeight: "700", fontSize: 12.5 },
  });
