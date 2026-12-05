import { useEffect, useState, useMemo } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import api from "@/services/api";
import { notify } from "@/utils/notify";
import {
  Agendamento,
  AlunoAgendamento,
  Especialidade,
  ProfessorResumo,
  Sala,
} from "@/types/agenda";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";
import SelectSheet, { Opcao } from "./SelectSheet";
import {
  diaDeDataHora,
  horaDeDataHora,
  horariosDisponiveis,
} from "@/utils/utils";

import { tr, useIdioma } from "@/i18n";
interface Props {
  visible: boolean;
  agendamento: Agendamento | null;
  onFechar: () => void;
  onSalvo: () => void;
}

type CampoSelect =
  | "horario"
  | "professor"
  | "sala"
  | "especialidade"
  | "aluno"
  | null;

function extrairLista<T>(payload: any, chave?: string): T[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (chave && Array.isArray(payload[chave])) return payload[chave];
  if (Array.isArray(payload.content)) return payload.content;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

export default function AulaEditSheet({
  visible,
  agendamento,
  onFechar,
  onSalvo,
}: Props) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const [professores, setProfessores] = useState<ProfessorResumo[]>([]);
  const [salas, setSalas] = useState<Sala[]>([]);
  const [especialidades, setEspecialidades] = useState<Especialidade[]>([]);
  const [todosAlunos, setTodosAlunos] = useState<AlunoAgendamento[]>([]);

  const [horario, setHorario] = useState("");
  const [professorId, setProfessorId] = useState("");
  const [salaId, setSalaId] = useState("");
  const [especialidadeId, setEspecialidadeId] = useState("");
  const [alunos, setAlunos] = useState<AlunoAgendamento[]>([]);

  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  // Alunos recém-adicionados que ficariam além do pacote de aulas (só avisa, não bloqueia).
  const [avisosPacote, setAvisosPacote] = useState<{ alunoId: number; mensagem: string }[]>([]);

  useEffect(() => {
    const jaNaAula = new Set((agendamento?.alunos || []).map((a) => a.id));
    const novos = alunos
      .map((a) => Number(a.id))
      .filter((id) => Number.isFinite(id) && id > 0 && !jaNaAula.has(id));
    if (!visible || !especialidadeId || novos.length === 0) {
      setAvisosPacote([]);
      return undefined;
    }
    let cancelado = false;
    api
      .get("api/agendamentos/verificar-pacote", {
        params: { alunoIds: novos.join(","), especialidadeId },
      })
      .then((res) => {
        if (!cancelado) {
          setAvisosPacote((res.data || []).filter((v: { excedeUmPacote?: boolean }) => v.excedeUmPacote));
        }
      })
      .catch(() => {
        if (!cancelado) setAvisosPacote([]);
      });
    return () => {
      cancelado = true;
    };
  }, [visible, alunos, especialidadeId, agendamento]);
  const [campoAberto, setCampoAberto] = useState<CampoSelect>(null);

  useEffect(() => {
    if (!visible || !agendamento) return;

    setHorario(horaDeDataHora(agendamento.dataHora));
    setProfessorId(
      String(agendamento.professorId ?? agendamento.idProfessor ?? ""),
    );
    setSalaId(String(agendamento.salaId ?? ""));
    setEspecialidadeId(String(agendamento.especialidadeId ?? ""));
    setAlunos(agendamento.alunos || []);

    setCarregando(true);

    Promise.all([
      api.get("api/professores").catch(() => ({ data: [] })),
      api.get("api/salas").catch(() => ({ data: [] })),
      api.get("api/especialidades").catch(() => ({ data: [] })),
      api.get("api/alunos").catch(() => ({ data: [] })),
    ])
      .then(([profRes, salaRes, espRes, alunoRes]) => {
        setProfessores(
          extrairLista<ProfessorResumo>(profRes.data, "professores"),
        );
        setSalas(extrairLista<Sala>(salaRes.data, "salas"));
        setEspecialidades(
          extrairLista<Especialidade>(espRes.data, "especialidades"),
        );
        setTodosAlunos(extrairLista<AlunoAgendamento>(alunoRes.data, "alunos"));
      })
      .catch((err) => {
        console.warn("Aviso ao carregar dados da edição:", err);
        notify.error(
          tr("x.erro_ao_carregar_dados_algumas_opcoes"),
        );
      })
      .finally(() => setCarregando(false));
  }, [visible, agendamento]);

  if (!agendamento) return null;

  const alunosDisponiveis = todosAlunos
    .filter((a) => a.id && a.nome && !alunos.find((s) => s.id === a.id))
    .sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }),
    );

  async function salvar() {
    setSalvando(true);

    try {
      const payload = {
        dataHora: `${diaDeDataHora(agendamento!.dataHora)}T${horario}:00`,
        professorId: Number(professorId),
        salaId: Number(salaId),
        especialidadeId: Number(especialidadeId),
        alunoIds: alunos.map((a) => a.id),
      };

      await api.patch(`api/agendamentos/${agendamento!.id}`, payload);
      notify.success(tr("x.aula_atualizada_com_sucesso"));
      onSalvo();
    } catch (error: any) {
      console.warn("Aviso ao salvar aula:", error?.response?.data);
      const data = error?.response?.data;
      notify.error(
        (typeof data === "string" ? data : data?.message || data?.erro) ||
          tr("x.erro_ao_salvar_alteracoes"),
      );
    } finally {
      setSalvando(false);
    }
  }

  const opcoesHorario: Opcao[] = horariosDisponiveis().map((h) => ({
    label: `${h}h`,
    value: h,
  }));

  const opcoesProfessor: Opcao[] = professores.map((p) => ({
    label: p.nome,
    value: String(p.id),
  }));

  const opcoesSala: Opcao[] = salas.map((s) => ({
    label: s.nome,
    value: String(s.id),
  }));

  const opcoesEspecialidade: Opcao[] = especialidades.map((e) => ({
    label: e.nome,
    value: String(e.id),
  }));

  const opcoesAluno: Opcao[] = alunosDisponiveis.map((a) => ({
    label: `${a.nome}${a.alunoComLimitacoesFisicas ? " (PCD)" : ""}`,
    value: String(a.id),
  }));

  const nomeDe = (lista: Opcao[], valor: string, vazio: string) =>
    lista.find((o) => o.value === valor)?.label || vazio;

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
            <Text style={styles.titulo}>{tr("x.editar_aula")}</Text>

            <TouchableOpacity style={styles.iconBtn} onPress={onFechar}>
              <Feather name="x" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {carregando ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
              <CampoSelecaoItem
                styles={styles}
                colors={colors}
                rotulo={tr("x.horario")}
                icone="clock"
                valor={horario ? `${horario}h` : tr("x.selecione")}
                onPress={() => setCampoAberto("horario")}
              />

              <CampoSelecaoItem
                styles={styles}
                colors={colors}
                rotulo={tr("x.especialidade")}
                icone="hash"
                valor={nomeDe(
                  opcoesEspecialidade,
                  especialidadeId,
                  tr("x.selecione"),
                )}
                onPress={() => setCampoAberto("especialidade")}
              />

              <CampoSelecaoItem
                styles={styles}
                colors={colors}
                rotulo={tr("x.sala")}
                icone="map-pin"
                valor={nomeDe(opcoesSala, salaId, tr("x.selecione"))}
                onPress={() => setCampoAberto("sala")}
              />

              <CampoSelecaoItem
                styles={styles}
                colors={colors}
                rotulo={tr("x.professor")}
                icone="user"
                valor={nomeDe(opcoesProfessor, professorId, tr("x.selecione"))}
                onPress={() => setCampoAberto("professor")}
              />

              <View style={styles.alunosHeader}>
                <Text style={styles.label}>Alunos ({alunos.length})</Text>

                <TouchableOpacity
                  style={styles.btnAdicionar}
                  onPress={() => setCampoAberto("aluno")}
                >
                  <Feather name="user-plus" size={14} color={colors.primary} />
                  <Text style={styles.btnAdicionarTexto}>{tr("x.adicionar")}</Text>
                </TouchableOpacity>
              </View>

              {alunos.length === 0 ? (
                <Text style={styles.semAlunos}>{tr("x.nenhum_aluno_na_aula")}</Text>
              ) : (
                alunos.map((aluno) => (
                  <View key={aluno.id} style={styles.alunoChip}>
                    <Text style={styles.alunoNome} numberOfLines={1}>
                      {aluno.nome}
                      {aluno.alunoComLimitacoesFisicas ? tr("x.pcd") : ""}
                    </Text>

                    <TouchableOpacity
                      onPress={() =>
                        setAlunos((prev) =>
                          prev.filter((a) => a.id !== aluno.id),
                        )
                      }
                      style={styles.iconBtn}
                    >
                      <Feather name="trash-2" size={15} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                ))
              )}

              {avisosPacote.length > 0 && (
                <View style={styles.avisoPacote} accessibilityRole="alert">
                  <View style={styles.avisoPacoteTitulo}>
                    <Feather name="alert-triangle" size={16} color={isDark ? "#fcd34d" : "#92400e"} />
                    <Text style={styles.avisoPacoteTituloTexto}>
                      {tr("x.aluno_sem_aulas_disponiveis_no_pacote")}
                    </Text>
                  </View>
                  {avisosPacote.map((a) => (
                    <Text key={a.alunoId} style={styles.avisoPacoteTexto}>
                      • {a.mensagem}
                    </Text>
                  ))}
                  <Text style={styles.avisoPacoteRodape}>
                    {tr("x.voce_ainda_pode_salvar_a_aula")}
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={[styles.btnSalvar, salvando && styles.btnDesabilitado]}
                onPress={salvar}
                disabled={salvando}
              >
                {salvando ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Feather name="save" size={17} color="#fff" />
                    <Text style={styles.btnSalvarTexto}>{tr("x.salvar_alteracoes")}</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </View>

      <SelectSheet
        visible={campoAberto === "horario"}
        titulo={tr("x.horario")}
        opcoes={opcoesHorario}
        valor={horario}
        onSelecionar={setHorario}
        onFechar={() => setCampoAberto(null)}
      />

      <SelectSheet
        visible={campoAberto === "especialidade"}
        titulo={tr("x.especialidade")}
        opcoes={opcoesEspecialidade}
        valor={especialidadeId}
        onSelecionar={setEspecialidadeId}
        onFechar={() => setCampoAberto(null)}
      />

      <SelectSheet
        visible={campoAberto === "sala"}
        titulo={tr("x.sala")}
        opcoes={opcoesSala}
        valor={salaId}
        onSelecionar={setSalaId}
        onFechar={() => setCampoAberto(null)}
      />

      <SelectSheet
        visible={campoAberto === "professor"}
        titulo={tr("x.professor")}
        opcoes={opcoesProfessor}
        valor={professorId}
        onSelecionar={setProfessorId}
        onFechar={() => setCampoAberto(null)}
      />

      <SelectSheet
        visible={campoAberto === "aluno"}
        titulo={tr("x.adicionar_aluno")}
        opcoes={opcoesAluno}
        valor=""
        onSelecionar={(valor) => {
          const aluno = todosAlunos.find((a) => String(a.id) === valor);
          if (aluno) setAlunos((prev) => [...prev, aluno]);
        }}
        onFechar={() => setCampoAberto(null)}
      />
    </Modal>
  );
}

function CampoSelecaoItem({
  styles,
  colors,
  rotulo,
  icone,
  valor,
  onPress,
}: {
  styles: any;
  colors: ThemeColors;
  rotulo: string;
  icone: keyof typeof Feather.glyphMap;
  valor: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.campo}>
      <Text style={styles.label}>{rotulo}</Text>

      <TouchableOpacity
        style={styles.campoBotao}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <Feather name={icone} size={17} color={colors.textSecondary} />

        <Text style={styles.campoValor} numberOfLines={1}>
          {valor}
        </Text>

        <Feather name="chevron-down" size={17} color={colors.textSecondary} />
      </TouchableOpacity>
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
      maxHeight: "88%",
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
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 10,
    },

    titulo: { fontSize: 18, fontWeight: "bold", color: colors.text },

    iconBtn: { padding: 7 },

    center: { paddingVertical: 60, alignItems: "center" },

    body: { paddingHorizontal: 20, paddingTop: 6 },

    campo: { marginBottom: 14 },

    label: { fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 7 },

    campoBotao: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: colors.inputBg,
      borderWidth: 1.5,
      borderColor: colors.inputBorder,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
    },

    campoValor: { flex: 1, fontSize: 15, color: colors.inputText },

    alunosHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 8,
      marginBottom: 10,
    },

    btnAdicionar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 9,
    },

    btnAdicionarTexto: { color: colors.primary, fontWeight: "700", fontSize: 12.5 },

    semAlunos: {
      fontSize: 13.5,
      color: colors.textMuted,
      fontStyle: "italic",
      marginBottom: 8,
    },

    alunoChip: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 11,
      paddingLeft: 14,
      paddingRight: 4,
      paddingVertical: 9,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },

    alunoNome: { flex: 1, fontSize: 14, color: colors.text, fontWeight: "500" },

    avisoPacote: {
      marginTop: 12,
      padding: 13,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? "#b45309" : "#fcd34d",
      backgroundColor: isDark ? "rgba(245,158,11,.12)" : "#fffbeb",
    },
    avisoPacoteTitulo: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
    avisoPacoteTituloTexto: { flex: 1, fontSize: 13, fontWeight: "700", color: isDark ? "#fcd34d" : "#92400e" },
    avisoPacoteTexto: { fontSize: 12.5, lineHeight: 18, color: isDark ? "#fde68a" : "#92400e" },
    avisoPacoteRodape: { fontSize: 11.5, marginTop: 8, color: isDark ? "#fde68a" : "#92400e" },
    btnSalvar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 15,
      marginTop: 18,
    },

    btnDesabilitado: { opacity: 0.6 },

    btnSalvarTexto: { color: "#fff", fontSize: 15, fontWeight: "bold" },
  });
