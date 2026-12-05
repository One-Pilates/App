import { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  Platform,
  ActivityIndicator,
  KeyboardAvoidingView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import DateTimePicker from "@/components/DateTimePickerCompat";
import api from "@/services/api";
import { notify } from "@/utils/notify";
import {
  AlunoAgendamento,
  Especialidade,
  ProfessorResumo,
  Sala,
} from "@/types/agenda";
import StepIndicator from "@/components/form/StepIndicator";
import CampoSelecao from "@/components/form/CampoSelecao";
import SelectSheet, { Opcao } from "@/components/agenda/SelectSheet";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";
import {
  dataParaIso,
  ehFimDeSemana,
  formatarDataExtensa,
  horariosDisponiveis,
  isoParaData,
  somarHoras,
} from "@/utils/utils";

import { tr, useIdioma } from "@/i18n";
const ETAPAS = () => [
  { label: tr("x.data_e_hora") },
  { label: tr("x.turma") },
  { label: tr("x.alunos") },
  { label: tr("x.confirmacao") },
];

type CampoAberto =
  | "horario"
  | "especialidade"
  | "sala"
  | "professor"
  | "aluno"
  | null;

type Erros = Record<string, string>;

function extrairLista<T>(payload: any, chave?: string): T[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (chave && Array.isArray(payload[chave])) return payload[chave];
  if (Array.isArray(payload.content)) return payload.content;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

export default function AulaForm({
  dataInicial,
  horarioInicial,
}: {
  dataInicial?: string;
  horarioInicial?: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const [etapaAtual, setEtapaAtual] = useState(1);
  const [erros, setErros] = useState<Erros>({});
  const [carregando, setCarregando] = useState(false);
  const [conflitos, setConflitos] = useState<string[] | null>(null);

  const [data, setData] = useState(() =>
    dataInicial && !ehFimDeSemana(isoParaData(dataInicial)) ? dataInicial : "",
  );
  const [horario, setHorario] = useState(horarioInicial || "");
  const [especialidadeId, setEspecialidadeId] = useState("");
  const [salaId, setSalaId] = useState("");
  const [professorId, setProfessorId] = useState("");
  const [alunos, setAlunos] = useState<AlunoAgendamento[]>([]);
  const [especialidades, setEspecialidades] = useState<Especialidade[]>([]);
  const [salas, setSalas] = useState<Sala[]>([]);
  const [professores, setProfessores] = useState<ProfessorResumo[]>([]);
  const [todosAlunos, setTodosAlunos] = useState<AlunoAgendamento[]>([]);
  const [campoAberto, setCampoAberto] = useState<CampoAberto>(null);
  const [dataAberta, setDataAberta] = useState(false);
  // Alunos que ficariam além do pacote de aulas (só avisa, nunca bloqueia o agendamento).
  const [avisosPacote, setAvisosPacote] = useState<{ alunoId: number; mensagem: string }[]>([]);

  useEffect(() => {
    const ids = alunos.map((a) => Number(a.id)).filter((id) => Number.isFinite(id) && id > 0);
    if (!especialidadeId || ids.length === 0) {
      setAvisosPacote([]);
      return undefined;
    }
    let cancelado = false;
    api
      .get("api/agendamentos/verificar-pacote", {
        params: { alunoIds: ids.join(","), especialidadeId },
      })
      .then((res) => {
        if (!cancelado) {
          setAvisosPacote((res.data || []).filter((v: { excedeUmPacote?: boolean }) => v.excedeUmPacote));
        }
      })
      .catch(() => {
        // o aviso é só informativo
        if (!cancelado) setAvisosPacote([]);
      });
    return () => {
      cancelado = true;
    };
  }, [alunos, especialidadeId]);

  useEffect(() => {
    Promise.all([
      api.get("api/especialidades").catch(() => ({ data: [] })),
      api.get("api/alunos").catch(() => ({ data: [] })),
    ])
      .then(([espRes, alunoRes]) => {
        setEspecialidades(
          extrairLista<Especialidade>(espRes.data, "especialidades"),
        );
        setTodosAlunos(
          extrairLista<AlunoAgendamento>(alunoRes.data, "alunos").filter(
            (a) => a.id && a.nome,
          ),
        );
      })
      .catch((error) => {
        console.warn("Aviso ao carregar dados:", error);
        notify.error(tr("x.nao_foi_possivel_carregar_os_dados"));
      });
  }, []);

  // Salas dependem da especialidade escolhida.
  useEffect(() => {
    setSalaId("");
    setProfessorId("");
    if (!especialidadeId) {
      setSalas([]);
      return;
    }

    api
      .get(`api/especialidades/salas/${especialidadeId}`)
      .then((res) => setSalas(extrairLista<Sala>(res.data, "salas")))
      .catch((err) => {
        console.warn("Aviso ao carregar salas:", err);
        setSalas([]);
      });
  }, [especialidadeId]);

  // Professores dependem da especialidade e só ficam disponíveis após escolher a sala.
  useEffect(() => {
    setProfessorId("");
    if (!especialidadeId || !salaId) {
      setProfessores([]);
      return;
    }

    api
      .get(`api/especialidades/professores/${especialidadeId}`)
      .then((res) =>
        setProfessores(extrairLista<ProfessorResumo>(res.data, "professores")),
      )
      .catch((err) => {
        console.warn("Aviso ao carregar professores:", err);
        setProfessores([]);
      });
  }, [salaId, especialidadeId]);

  function onChangeData(_event: any, selecionada?: Date) {
    if (Platform.OS !== "ios") setDataAberta(false);
    if (!selecionada) return;

    if (ehFimDeSemana(selecionada)) {
      notify.warning(tr("x.aulas_nao_podem_ser_agendadas_aos"));
      return;
    }

    setData(dataParaIso(selecionada));
    setErros((prev) => ({ ...prev, data: "" }));
  }

  function validarEtapa(): boolean {
    const novos: Erros = {};
    if (etapaAtual === 1) {
      if (!data) novos.data = tr("x.data_e_obrigatoria");
      if (!horario) novos.horario = tr("x.horario_e_obrigatorio");
    }
    if (etapaAtual === 2) {
      if (!especialidadeId) novos.especialidade = tr("x.especialidade_e_obrigatoria");
      if (!salaId) novos.sala = tr("x.sala_e_obrigatoria");
      if (!professorId) novos.professor = tr("x.professor_e_obrigatorio");
    }
    if (etapaAtual === 3) {
      if (alunos.length === 0) novos.alunos = tr("x.selecione_pelo_menos_um_aluno");
    }

    setErros(novos);
    return Object.keys(novos).length === 0;
  }

  function proximaEtapa() {
    if (!validarEtapa()) {
      notify.warning(tr("x.preencha_todos_os_campos_obrigatorios"));
      return;
    }
    if (etapaAtual < 4) setEtapaAtual(etapaAtual + 1);
  }

  function resetar() {
    setEtapaAtual(1);
    setErros({});
    setConflitos(null);
    setData(
      dataInicial && !ehFimDeSemana(isoParaData(dataInicial))
        ? dataInicial
        : "",
    );
    setHorario(horarioInicial || "");
    setEspecialidadeId("");
    setSalaId("");
    setProfessorId("");
    setAlunos([]);
  }

  function cancelar() {
    Alert.alert(
      tr("x.cancelar_cadastro"),
      "Tem certeza? Todos os dados serão perdidos.",
      [
        { text: tr("x.nao_continuar"), style: "cancel" },
        {
          text: tr("x.sim_cancelar"),
          style: "destructive",
          onPress: () => {
            resetar();
            router.back();
          },
        },
      ],
    );
  }

  async function criarAula(usarAbsoluto = false) {
    setCarregando(true);

    try {
      const payload = {
        dataHora: `${data}T${horario}:00`,
        professorId: Number(professorId),
        salaId: Number(salaId),
        especialidadeId: Number(especialidadeId),
        alunoIds: alunos
          .map((a) => Number(a.id))
          .filter((id) => Number.isFinite(id) && id > 0),
      };

      const resposta = await api.post(
        usarAbsoluto ? "api/agendamentos/absoluto" : "api/agendamentos",
        payload,
      );

      // a aula foi salva; os avisos só informam quem ficou além do pacote de aulas
      const avisos: string[] = Array.isArray(resposta.data?.avisos)
        ? resposta.data.avisos.map(String)
        : [];
      if (avisos.length > 0) {
        notify.warning(`Aula criada. ${avisos.join("\n")}`, "Pacote de aulas");
      } else {
        notify.success(tr("x.aula_criada_com_sucesso"));
      }

      const destino = {
        idProfessor: String(professorId),
        idSala: String(salaId),
      };

      resetar();
      router.replace({ pathname: "/(secretary)/agenda", params: destino });
    } catch (error: any) {
      const resposta = error?.response?.data;
      const listaConflitos = Array.isArray(resposta?.erros)
        ? resposta.erros
        : [];

      if (listaConflitos.length) {
        setConflitos(listaConflitos.map(String));
        return;
      }

      console.warn("Aviso ao criar aula:", resposta);
      notify.error(
        (typeof resposta === "string"
          ? resposta
          : resposta?.erro || resposta?.message) ||
          tr("x.erro_ao_criar_aula_tente_novamente"),
      );
    } finally {
      setCarregando(false);
    }
  }

  const alunosDisponiveis = todosAlunos
    .filter((a) => !alunos.find((s) => s.id === a.id))
    .sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }),
    );

  const opcoesHorario: Opcao[] = horariosDisponiveis().map((h) => ({
    label: `${h}h`,
    value: h,
  }));

  const opcoesEspecialidade: Opcao[] = especialidades.map((e) => ({
    label: e.nome,
    value: String(e.id),
  }));

  const opcoesSala: Opcao[] = salas.map((s) => ({
    label: s.nome,
    value: String(s.id),
  }));

  const opcoesProfessor: Opcao[] = professores.map((p) => ({
    label: p.nome,
    value: String(p.id),
  }));

  const opcoesAluno: Opcao[] = alunosDisponiveis.map((a) => ({
    label: `${a.nome}${a.alunoComLimitacoesFisicas ? " (PCD)" : ""}`,
    value: String(a.id),
  }));

  const nomeDe = (lista: Opcao[], valor: string) =>
    lista.find((o) => o.value === valor)?.label;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top > 0 ? insets.top + 6 : 14 }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity style={styles.backButton} onPress={cancelar}>
            <Feather name="arrow-left" size={22} color={colors.text} />
          </TouchableOpacity>

          <Text style={styles.title}>{tr("x.criar_aula")}</Text>

          <View style={styles.stepBadge}>
            <Text style={styles.stepBadgeText}>
              {tr("x.etapa_de", { v0: etapaAtual, v1: ETAPAS().length })}
            </Text>
          </View>
        </View>

        <StepIndicator
          etapas={ETAPAS()}
          etapaAtual={etapaAtual}
          onIrParaEtapa={setEtapaAtual}
        />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {etapaAtual === 1 && (
          <EtapaCard
            styles={styles}
            colors={colors}
            icone="calendar"
            titulo={tr("x.quando_sera_a_aula")}
            subtitulo={tr("x.selecione_a_data_e_o_horario")}
          >
            <View style={styles.campo}>
              <Text style={styles.label}>
                {tr("x.data")}<Text style={styles.obrigatorio}> *</Text>
              </Text>

              <TouchableOpacity
                style={[styles.campoBotao, !!erros.data && styles.campoErro]}
                onPress={() => setDataAberta(true)}
                activeOpacity={0.7}
              >
                <Feather name="calendar" size={17} color={colors.textSecondary} />

                <Text style={[styles.campoValor, !data && styles.placeholder]}>
                  {data ? formatarDataExtensa(data) : tr("x.selecione_a_data")}
                </Text>
              </TouchableOpacity>

              {erros.data ? (
                <Text style={styles.erroTexto}>{erros.data}</Text>
              ) : null}
            </View>

            <CampoSelecao
              label={tr("x.horario")}
              icone="clock"
              obrigatorio
              valor={horario ? `${horario}h` : ""}
              placeholder={tr("x.selecione_um_horario")}
              erro={erros.horario}
              dica={
                horario
                  ? tr("x.duracao_de_1_hora_termino_as", { v0: somarHoras(horario, 1) })
                  : tr("x.as_aulas_duram_1_hora")
              }
              onPress={() => setCampoAberto("horario")}
            />
          </EtapaCard>
        )}

        {etapaAtual === 2 && (
          <EtapaCard
            styles={styles}
            colors={colors}
            icone="users"
            titulo={tr("x.qual_e_a_turma")}
            subtitulo={tr("x.defina_especialidade_sala_e_professor_resp")}
          >
            <CampoSelecao
              label={tr("x.especialidade")}
              icone="hash"
              obrigatorio
              valor={nomeDe(opcoesEspecialidade, especialidadeId)}
              placeholder={tr("x.selecione_uma_especialidade")}
              erro={erros.especialidade}
              onPress={() => setCampoAberto("especialidade")}
            />

            <CampoSelecao
              label={tr("x.sala")}
              icone="map-pin"
              obrigatorio
              valor={nomeDe(opcoesSala, salaId)}
              placeholder={
                especialidadeId
                  ? tr("x.selecione_uma_sala")
                  : tr("x.selecione_a_especialidade_primeiro")
              }
              desabilitado={!especialidadeId}
              erro={erros.sala}
              dica={
                !especialidadeId
                  ? tr("x.selecione_a_especialidade_primeiro")
                  : undefined
              }
              onPress={() => setCampoAberto("sala")}
            />

            <CampoSelecao
              label={tr("x.professor")}
              icone="user"
              obrigatorio
              valor={nomeDe(opcoesProfessor, professorId)}
              placeholder={
                salaId ? tr("x.selecione_um_professor") : tr("x.selecione_a_sala_primeiro")
              }
              desabilitado={!especialidadeId || !salaId}
              erro={erros.professor}
              dica={
                especialidadeId && !salaId
                  ? tr("x.selecione_a_sala_primeiro")
                  : undefined
              }
              onPress={() => setCampoAberto("professor")}
            />
          </EtapaCard>
        )}

        {etapaAtual === 3 && (
          <EtapaCard
            styles={styles}
            colors={colors}
            icone="user-plus"
            titulo={tr("x.quais_alunos_participarao")}
            subtitulo={tr("x.selecione_os_alunos_da_turma")}
          >
            <TouchableOpacity
              style={styles.btnAdicionar}
              onPress={() => setCampoAberto("aluno")}
              activeOpacity={0.8}
            >
              <Feather name="user-plus" size={16} color={colors.primary} />
              <Text style={styles.btnAdicionarTexto}>{tr("x.adicionar_aluno")}</Text>
            </TouchableOpacity>

            {erros.alunos ? (
              <Text style={styles.erroTexto}>{erros.alunos}</Text>
            ) : null}

            <View style={styles.alunosHeader}>
              <Text style={styles.label}>{tr("x.alunos_selecionados")}</Text>

              {alunos.length > 0 && (
                <View style={styles.contador}>
                  <Text style={styles.contadorTexto}>{alunos.length}</Text>
                </View>
              )}
            </View>

            {alunos.length === 0 ? (
              <Text style={styles.semAlunos}>
                {tr("x.nenhum_aluno_adicionado_ainda")}
              </Text>
            ) : (
              alunos.map((aluno) => (
                <View key={aluno.id} style={styles.alunoChip}>
                  <Text style={styles.alunoNome} numberOfLines={1}>
                    {aluno.nome}
                    {aluno.alunoComLimitacoesFisicas ? tr("x.pcd") : ""}
                  </Text>

                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() =>
                      setAlunos((prev) => prev.filter((a) => a.id !== aluno.id))
                    }
                  >
                    <Feather name="trash-2" size={15} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              ))
            )}
          </EtapaCard>
        )}

        {etapaAtual === 4 && (
          <EtapaCard
            styles={styles}
            colors={colors}
            icone="check-circle"
            titulo={tr("x.confirme_os_dados")}
            subtitulo={tr("x.revise_as_informacoes_antes_de_criar")}
          >
            <View style={styles.resumo}>
              <Text style={styles.resumoTitulo}>
                {nomeDe(opcoesEspecialidade, especialidadeId) || "—"} —{" "}
                {horario}h
              </Text>

              <Text style={styles.resumoSub}>
                {formatarDataExtensa(data)} ·{" "}
                {nomeDe(opcoesSala, salaId) || "—"} · Prof.{" "}
                {nomeDe(opcoesProfessor, professorId) || "—"}
              </Text>
            </View>

            <Secao styles={styles} colors={colors} titulo={tr("x.data_e_hora")} onEditar={() => setEtapaAtual(1)}>
              <Linha styles={styles} rotulo={tr("x.data")} valor={formatarDataExtensa(data)} />
              <Linha
                styles={styles}
                rotulo={tr("x.horario")}
                valor={tr("x.h_as_h", { v0: horario, v1: somarHoras(horario, 1) })}
              />
            </Secao>

            <Secao styles={styles} colors={colors} titulo={tr("x.turma")} onEditar={() => setEtapaAtual(2)}>
              <Linha
                styles={styles}
                rotulo={tr("x.especialidade")}
                valor={nomeDe(opcoesEspecialidade, especialidadeId)}
              />
              <Linha styles={styles} rotulo={tr("x.sala")} valor={nomeDe(opcoesSala, salaId)} />
              <Linha
                styles={styles}
                rotulo={tr("x.professor")}
                valor={nomeDe(opcoesProfessor, professorId)}
              />
            </Secao>

            <Secao
              styles={styles}
              colors={colors}
              titulo={`Alunos (${alunos.length})`}
              onEditar={() => setEtapaAtual(3)}
            >
              {alunos.map((a) => (
                <Linha
                  key={a.id}
                  styles={styles}
                  rotulo={a.nome}
                  valor={a.alunoComLimitacoesFisicas ? "PCD" : "—"}
                />
              ))}
            </Secao>
          </EtapaCard>
        )}

        {(etapaAtual === 3 || etapaAtual === 4) && avisosPacote.length > 0 && (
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
              {tr("x.voce_ainda_pode_agendar_a_aula")}
            </Text>
          </View>
        )}

        <View style={styles.acoes}>
          {etapaAtual > 1 && (
            <TouchableOpacity
              style={styles.btnVoltar}
              onPress={() => setEtapaAtual(etapaAtual - 1)}
              disabled={carregando}
            >
              <Feather name="arrow-left" size={16} color={colors.textSecondary} />
              <Text style={styles.btnVoltarTexto}>{tr("x.voltar")}</Text>
            </TouchableOpacity>
          )}

          {etapaAtual < 4 ? (
            <TouchableOpacity style={styles.btnProximo} onPress={proximaEtapa}>
              <Text style={styles.btnProximoTexto}>{tr("x.proximo")}</Text>
              <Feather name="arrow-right" size={16} color="#fff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.btnCriar, carregando && styles.btnDesabilitado]}
              onPress={() => criarAula(false)}
              disabled={carregando}
            >
              {carregando ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Feather name="check" size={17} color="#fff" />
                  <Text style={styles.btnCriarTexto}>{tr("x.confirmar_e_criar")}</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {dataAberta && (
        <DateTimePicker
          value={isoParaData(data)}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onValueChange={onChangeData}
          onDismiss={() => setDataAberta(false)}
        />
      )}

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
          if (aluno) {
            setAlunos((prev) => [...prev, aluno]);
            setErros((prev) => ({ ...prev, alunos: "" }));
          }
        }}
        onFechar={() => setCampoAberto(null)}
      />

      <ModalConflitos
        styles={styles}
        colors={colors}
        conflitos={conflitos}
        carregando={carregando}
        onCancelar={() => setConflitos(null)}
        onConfirmar={() => {
          setConflitos(null);
          criarAula(true);
        }}
      />
    </KeyboardAvoidingView>
  );
}

function ModalConflitos({
  styles,
  colors,
  conflitos,
  carregando,
  onCancelar,
  onConfirmar,
}: {
  styles: any;
  colors: ThemeColors;
  conflitos: string[] | null;
  carregando: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
}) {
  return (
    <Modal
      visible={!!conflitos}
      transparent
      animationType="fade"
      onRequestClose={onCancelar}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <View style={styles.modalIcone}>
              <Feather name="alert-triangle" size={22} color={colors.primary} />
            </View>

            <View style={styles.flex1}>
              <Text style={styles.modalTitulo}>{tr("x.conflito_de_agendamento")}</Text>
              <Text style={styles.modalSubtitulo}>
                {tr("x.foram_encontrados_conflitos_deseja_continu")}
              </Text>
            </View>
          </View>

          <ScrollView style={styles.modalLista}>
            {(conflitos || []).map((erro, i) => (
              <View key={`${i}-${erro}`} style={styles.conflitoItem}>
                <Text style={styles.conflitoBullet}>•</Text>
                <Text style={styles.conflitoTexto}>{erro}</Text>
              </View>
            ))}
          </ScrollView>

          <View style={styles.modalAcoes}>
            <TouchableOpacity
              style={styles.modalBtnCancelar}
              onPress={onCancelar}
            >
              <Text style={styles.modalBtnCancelarTexto}>{tr("x.cancelar")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalBtnConfirmar}
              onPress={onConfirmar}
              disabled={carregando}
            >
              <Text style={styles.modalBtnConfirmarTexto}>
                {tr("x.criar_mesmo_assim")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function EtapaCard({
  styles,
  colors,
  icone,
  titulo,
  subtitulo,
  children,
}: {
  styles: any;
  colors: ThemeColors;
  icone: keyof typeof Feather.glyphMap;
  titulo: string;
  subtitulo: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.etapaHeader}>
        <View style={styles.etapaIcon}>
          <Feather name={icone} size={18} color={colors.primary} />
        </View>

        <View style={styles.flex1}>
          <Text style={styles.etapaTitle}>{titulo}</Text>
          <Text style={styles.etapaSubtitle}>{subtitulo}</Text>
        </View>
      </View>

      {children}
    </View>
  );
}

function Secao({
  styles,
  colors,
  titulo,
  onEditar,
  children,
}: {
  styles: any;
  colors: ThemeColors;
  titulo: string;
  onEditar: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.secao}>
      <View style={styles.secaoHeader}>
        <Text style={styles.secaoTitulo}>{titulo}</Text>

        <TouchableOpacity style={styles.btnEditarMini} onPress={onEditar}>
          <Feather name="edit-2" size={12} color={colors.primary} />
          <Text style={styles.btnEditarMiniTexto}>{tr("x.editar")}</Text>
        </TouchableOpacity>
      </View>

      {children}
    </View>
  );
}

function Linha({
  styles,
  rotulo,
  valor,
}: {
  styles: any;
  rotulo: string;
  valor?: string;
}) {
  return (
    <View style={styles.linha}>
      <Text style={styles.linhaRotulo}>{rotulo}</Text>
      <Text style={styles.linhaValor}>{valor || "—"}</Text>
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    header: {
      backgroundColor: colors.surfaceCard,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    headerTop: { flexDirection: "row", alignItems: "center", marginBottom: 16 },

    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },

    title: {
      flex: 1,
      fontSize: 18,
      fontWeight: "bold",
      color: colors.text,
      marginLeft: 12,
    },

    stepBadge: {
      backgroundColor: colors.primaryLight,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },

    stepBadgeText: { fontSize: 12, color: colors.primary, fontWeight: "600" },

    scroll: { flex: 1 },

    scrollContent: { padding: 16, paddingBottom: 48 },

    card: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 20,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 6,
      elevation: 2,
    },

    etapaHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 20,
      gap: 12,
    },

    etapaIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.primaryLight,
      justifyContent: "center",
      alignItems: "center",
    },

    flex1: { flex: 1 },

    etapaTitle: { fontSize: 17, fontWeight: "bold", color: colors.text },

    etapaSubtitle: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },

    campo: { marginBottom: 16 },

    label: { fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 7 },

    obrigatorio: { color: colors.danger },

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

    campoErro: { borderColor: colors.danger },

    campoValor: { flex: 1, fontSize: 15, color: colors.inputText },

    placeholder: { color: colors.inputPlaceholder },

    erroTexto: { fontSize: 12, color: colors.danger, marginTop: 4 },

    btnAdicionar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      backgroundColor: colors.primaryLight,
      borderRadius: 12,
      paddingVertical: 13,
      borderWidth: 1.5,
      borderColor: isDark ? "rgba(234, 96, 30, 0.4)" : "#ffd9c2",
    },

    btnAdicionarTexto: { color: colors.primary, fontWeight: "700", fontSize: 14 },

    alunosHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 20,
      marginBottom: 10,
    },

    contador: {
      backgroundColor: colors.primary,
      minWidth: 24,
      height: 24,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 7,
    },

    contadorTexto: { color: "#fff", fontWeight: "bold", fontSize: 12 },

    semAlunos: { fontSize: 13.5, color: colors.textMuted, fontStyle: "italic" },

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

    iconBtn: { padding: 7 },

    resumo: {
      backgroundColor: colors.primaryLight,
      borderRadius: 12,
      padding: 14,
      marginBottom: 18,
      borderWidth: 1,
      borderColor: isDark ? "rgba(234, 96, 30, 0.3)" : "#ffd9c2",
    },

    resumoTitulo: { fontSize: 15.5, fontWeight: "bold", color: colors.primary },

    resumoSub: {
      fontSize: 12.5,
      color: isDark ? "#fdba74" : "#9a3412",
      marginTop: 4,
      lineHeight: 18,
    },

    secao: { marginBottom: 18 },

    secaoHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8,
      paddingBottom: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    secaoTitulo: { fontSize: 14, fontWeight: "bold", color: colors.primary },

    btnEditarMini: { flexDirection: "row", alignItems: "center", gap: 4 },

    btnEditarMiniTexto: { fontSize: 12, color: colors.primary, fontWeight: "600" },

    linha: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingVertical: 6,
      gap: 12,
    },

    linhaRotulo: { fontSize: 13, color: colors.textSecondary, flex: 1 },

    linhaValor: {
      fontSize: 13.5,
      color: colors.text,
      fontWeight: "600",
      textAlign: "right",
    },

    acoes: { flexDirection: "row", gap: 12 },
    avisoPacote: {
      marginBottom: 14,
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

    btnVoltar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 12,
      paddingVertical: 15,
      paddingHorizontal: 20,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },

    btnVoltarTexto: { color: colors.textSecondary, fontSize: 15, fontWeight: "bold" },

    btnProximo: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 15,
    },

    btnProximoTexto: { color: "#fff", fontSize: 15, fontWeight: "bold" },

    btnCriar: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: "#16a34a",
      borderRadius: 12,
      paddingVertical: 15,
    },

    btnDesabilitado: { opacity: 0.6 },

    btnCriarTexto: { color: "#fff", fontSize: 15, fontWeight: "bold" },

    modalOverlay: {
      flex: 1,
      backgroundColor: isDark ? "rgba(0,0,0,0.7)" : "rgba(15,23,42,0.45)",
      justifyContent: "center",
      padding: 24,
    },

    modalContent: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 20,
      overflow: "hidden",
      maxHeight: "75%",
      borderWidth: isDark ? 1 : 0,
      borderColor: colors.border,
    },

    modalHeader: {
      flexDirection: "row",
      gap: 14,
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    modalIcone: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },

    modalTitulo: { fontSize: 16, fontWeight: "bold", color: colors.text },

    modalSubtitulo: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 3,
      lineHeight: 18,
    },

    modalLista: { paddingHorizontal: 20, paddingTop: 16 },

    conflitoItem: {
      flexDirection: "row",
      gap: 10,
      backgroundColor: isDark ? "rgba(234, 96, 30, 0.15)" : "#fff7ed",
      borderWidth: 1,
      borderColor: isDark ? "rgba(234, 96, 30, 0.3)" : "#ffedd5",
      borderRadius: 12,
      padding: 12,
      marginBottom: 10,
    },

    conflitoBullet: { color: colors.primary, fontWeight: "bold", fontSize: 15 },

    conflitoTexto: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 19 },

    modalAcoes: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 10,
      padding: 16,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },

    modalBtnCancelar: {
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.surfaceSubtle,
    },

    modalBtnCancelarTexto: { color: colors.textSecondary, fontWeight: "600", fontSize: 14 },

    modalBtnConfirmar: {
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: colors.primary,
    },

    modalBtnConfirmarTexto: { color: "#fff", fontWeight: "bold", fontSize: 14 },
  });
