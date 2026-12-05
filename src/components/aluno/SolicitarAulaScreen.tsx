import React, { useEffect, useMemo, useState } from "react";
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
import BotaoCalendario from "@/components/BotaoCalendario";
import { useRouter } from "expo-router";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { useCarregar } from "@/hooks/useCarregar";
import { mensagemDeErro } from "@/services/aluno";
import {
  solicitacoesApi,
  type EspecialidadeSolicitavel,
  type HorarioDisponivel,
  type ResultadoSolicitacao,
} from "@/services/solicitacoes";
import { formatarDataLonga, formatarDiaCurto, formatarHora, paraISODate, somarDias } from "@/utils/studentUtils";
import { Cabecalho, Carregando, Erro, Vazio } from "./ui";

const DIAS_A_FRENTE = 30;

function textoCreditos(n: number) {
  return `${n} ${n === 1 ? "crédito" : "créditos"}`;
}

/**
 * O aluno escolhe a especialidade (só as que têm crédito livre), filtra por professor se quiser e vê os horários.
 * Turma coletiva com vaga entra direto; horário livre vira um pedido para a secretaria.
 */
export default function SolicitarAulaScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const especialidades = useCarregar(() => solicitacoesApi.especialidades(), []);
  const [especialidadeId, setEspecialidadeId] = useState<number | null>(null);
  const [professorId, setProfessorId] = useState<number | null>(null);
  const [dia, setDia] = useState<string | null>(null);
  const [escolhido, setEscolhido] = useState<HorarioDisponivel | null>(null);

  // primeira especialidade selecionada assim que a lista chega
  useEffect(() => {
    const lista = especialidades.dados;
    if (lista?.length && !lista.some((e) => e.especialidadeId === especialidadeId)) {
      setEspecialidadeId(lista[0].especialidadeId);
      setProfessorId(null);
    }
  }, [especialidades.dados, especialidadeId]);

  const especialidade: EspecialidadeSolicitavel | undefined = especialidades.dados?.find(
    (e) => e.especialidadeId === especialidadeId,
  );

  const horarios = useCarregar(async () => {
    if (!especialidadeId) return [] as HorarioDisponivel[];
    const hoje = new Date();
    return solicitacoesApi.horarios(
      especialidadeId,
      paraISODate(hoje),
      paraISODate(somarDias(hoje, DIAS_A_FRENTE)),
      professorId,
    );
  }, [especialidadeId, professorId]);

  const porDia = useMemo(() => {
    const mapa = new Map<string, HorarioDisponivel[]>();
    for (const h of horarios.dados || []) {
      const chave = h.dataHora.slice(0, 10);
      mapa.set(chave, [...(mapa.get(chave) || []), h]);
    }
    return mapa;
  }, [horarios.dados]);

  const dias = useMemo(() => {
    const lista: string[] = [];
    const hoje = new Date();
    for (let i = 0; i <= DIAS_A_FRENTE; i++) {
      const d = somarDias(hoje, i);
      if (d.getDay() !== 0 && d.getDay() !== 6) lista.push(paraISODate(d));
    }
    return lista;
  }, []);

  // mantém um dia com horários selecionado
  useEffect(() => {
    if (!horarios.dados) return;
    if (!dia || !porDia.has(dia)) {
      setDia(dias.find((d) => porDia.has(d)) ?? null);
    }
  }, [horarios.dados, porDia, dias, dia]);

  const doDia = dia ? porDia.get(dia) || [] : [];

  function trocarEspecialidade(id: number) {
    setEspecialidadeId(id);
    setProfessorId(null);
    setDia(null);
  }

  return (
    <View style={styles.container}>
      <Cabecalho titulo="Solicitar aula" voltar />
      {especialidades.carregando && !especialidades.dados ? (
        <Carregando />
      ) : especialidades.erro && !especialidades.dados ? (
        <Erro mensagem={especialidades.erro} onTentar={especialidades.recarregar} />
      ) : !especialidades.dados?.length ? (
        <Vazio
          icone="credit-card"
          titulo="Sem créditos livres"
          texto="Você não tem créditos para agendar no momento. Fale com a secretaria para renovar o pacote."
        />
      ) : (
        <ScrollView contentContainerStyle={styles.conteudo} showsVerticalScrollIndicator={false}>
          <Text style={styles.rotulo}>Especialidade</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {especialidades.dados.map((e) => {
              const ativo = e.especialidadeId === especialidadeId;
              return (
                <TouchableOpacity
                  key={e.especialidadeId}
                  style={[styles.chip, ativo && styles.chipAtivo]}
                  onPress={() => trocarEspecialidade(e.especialidadeId)}
                >
                  <Text style={[styles.chipTexto, ativo && styles.chipTextoAtivo]}>{e.especialidade}</Text>
                  <Text style={[styles.chipSub, ativo && styles.chipTextoAtivo]}>{textoCreditos(e.creditosDisponiveis)}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {especialidade && especialidade.professores.length > 1 ? (
            <>
              <Text style={styles.rotulo}>Professor</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {[{ id: null as number | null, nome: "Todos" }, ...especialidade.professores].map((p) => {
                  const ativo = p.id === professorId;
                  return (
                    <TouchableOpacity
                      key={p.id ?? "todos"}
                      style={[styles.chip, ativo && styles.chipAtivo]}
                      onPress={() => {
                        setProfessorId(p.id);
                        setDia(null);
                      }}
                    >
                      <Text style={[styles.chipTexto, ativo && styles.chipTextoAtivo]}>{p.nome}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          ) : null}

          <Text style={styles.rotulo}>Dia</Text>
          {horarios.carregando && !horarios.dados ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 30 }} />
          ) : horarios.erro ? (
            <Erro mensagem={horarios.erro} onTentar={horarios.recarregar} />
          ) : porDia.size === 0 ? (
            <Vazio titulo="Nenhum horário disponível" texto="Tente outra especialidade ou outro professor." />
          ) : (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {dias.map((d) => {
                  const qtd = porDia.get(d)?.length || 0;
                  const ativo = d === dia;
                  const data = new Date(`${d}T12:00:00`);
                  return (
                    <TouchableOpacity
                      key={d}
                      disabled={qtd === 0}
                      style={[styles.dia, ativo && styles.chipAtivo, qtd === 0 && styles.diaVazio]}
                      onPress={() => setDia(d)}
                    >
                      <Text style={[styles.diaSemana, ativo && styles.chipTextoAtivo]}>
                        {formatarDiaCurto(data).split(",")[0]}
                      </Text>
                      <Text style={[styles.diaNumero, ativo && styles.chipTextoAtivo]}>{data.getDate()}</Text>
                      <Text style={[styles.chipSub, ativo && styles.chipTextoAtivo]}>
                        {qtd ? `${qtd} hor.` : "—"}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {dia ? <Text style={styles.diaTitulo}>{formatarDataLonga(new Date(`${dia}T12:00:00`))}</Text> : null}
              {doDia.map((h) => (
                <HorarioCartao key={`${h.dataHora}-${h.tipo}-${h.agendamentoId ?? ""}`} horario={h} styles={styles}
                  colors={colors} onEscolher={() => setEscolhido(h)} />
              ))}
              <Text style={styles.legenda}>
                Turma com vaga: você entra na hora. Horário livre: a secretaria confirma e você recebe um aviso. O
                crédito fica reservado enquanto o pedido espera resposta.
              </Text>
            </>
          )}
        </ScrollView>
      )}

      {escolhido && especialidade ? (
        <ConfirmarSheet
          horario={escolhido}
          especialidade={especialidade}
          professorFiltro={professorId}
          styles={styles}
          colors={colors}
          onFechar={() => setEscolhido(null)}
          onConcluir={() => {
            setEscolhido(null);
            router.back();
          }}
          onFalha={() => {
            horarios.recarregar();
            especialidades.recarregar();
          }}
        />
      ) : null}
    </View>
  );
}

function HorarioCartao({
  horario,
  styles,
  colors,
  onEscolher,
}: {
  horario: HorarioDisponivel;
  styles: ReturnType<typeof getStyles>;
  colors: ThemeColors;
  onEscolher: () => void;
}) {
  const turma = horario.tipo === "TURMA";
  return (
    <View style={styles.cartao}>
      <Text style={styles.hora}>{formatarHora(horario.dataHora)}</Text>
      <View style={{ flex: 1 }}>
        <View style={[styles.selo, turma ? styles.seloTurma : styles.seloLivre]}>
          <Feather name={turma ? "users" : "send"} size={11} color={turma ? colors.success : colors.primary} />
          <Text style={[styles.seloTexto, { color: turma ? colors.success : colors.primary }]}>
            {turma ? "Turma com vaga" : "Horário livre"}
          </Text>
        </View>
        {turma ? (
          <Text style={styles.detalhe}>
            {horario.professor} · {horario.sala} · {horario.vagas} {horario.vagas === 1 ? "vaga" : "vagas"}
          </Text>
        ) : (
          <Text style={styles.detalhe} numberOfLines={2}>
            {horario.professores.map((p) => p.nome).join(", ")}
          </Text>
        )}
      </View>
      <TouchableOpacity style={styles.botaoPequeno} onPress={onEscolher}>
        <Text style={styles.botaoPequenoTexto}>{turma ? "Agendar" : "Solicitar"}</Text>
      </TouchableOpacity>
    </View>
  );
}

function ConfirmarSheet({
  horario,
  especialidade,
  professorFiltro,
  styles,
  colors,
  onFechar,
  onConcluir,
  onFalha,
}: {
  horario: HorarioDisponivel;
  especialidade: EspecialidadeSolicitavel;
  professorFiltro: number | null;
  styles: ReturnType<typeof getStyles>;
  colors: ThemeColors;
  onFechar: () => void;
  onConcluir: () => void;
  onFalha: () => void;
}) {
  const turma = horario.tipo === "TURMA";
  const [professorId, setProfessorId] = useState<number | null>(
    professorFiltro ?? (horario.professores.length === 1 ? horario.professores[0].id : null),
  );
  const [observacao, setObservacao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState<ResultadoSolicitacao | null>(null);

  async function enviar() {
    setEnviando(true);
    setErro("");
    try {
      const r = await solicitacoesApi.solicitar({
        especialidadeId: especialidade.especialidadeId,
        dataHora: horario.dataHora,
        agendamentoId: turma ? horario.agendamentoId : null,
        professorId: turma ? null : professorId,
        observacao: observacao.trim() || null,
      });
      setResultado(r);
    } catch (e) {
      setErro(mensagemDeErro(e));
      onFalha();
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={resultado ? onConcluir : onFechar}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.fundo} onPress={resultado ? onConcluir : onFechar} />
        <View style={styles.sheet}>
          {resultado ? (
            <View style={{ alignItems: "center", paddingVertical: 10 }}>
              <Feather
                name={resultado.tipo === "AGENDADA" ? "check-circle" : "send"}
                size={38}
                color={resultado.tipo === "AGENDADA" ? colors.success : colors.primary}
              />
              <Text style={styles.sheetTitulo}>
                {resultado.tipo === "AGENDADA" ? "Aula agendada" : "Pedido enviado"}
              </Text>
              <Text style={styles.sheetTexto}>{resultado.mensagem}</Text>
              {resultado.tipo === "AGENDADA" ? (
                <View style={{ alignSelf: "stretch", marginTop: 16, marginBottom: -14 }}>
                  <BotaoCalendario
                    evento={{
                      titulo: `${especialidade.especialidade} · OnePilates`,
                      inicio: horario.dataHora,
                      local: horario.sala ? `OnePilates · ${horario.sala}` : "OnePilates",
                      notas: horario.professor ? `Professor(a): ${horario.professor}` : null,
                    }}
                  />
                </View>
              ) : null}
              <TouchableOpacity style={styles.botao} onPress={onConcluir}>
                <Text style={styles.botaoTexto}>Ver minha agenda</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.sheetTitulo}>{turma ? "Entrar na turma" : "Solicitar horário"}</Text>
              <Text style={styles.sheetTexto}>
                {especialidade.especialidade} · {formatarDiaCurto(horario.dataHora)} às {formatarHora(horario.dataHora)}
                {turma ? `\n${horario.professor} · ${horario.sala}` : ""}
              </Text>

              {!turma && horario.professores.length > 1 ? (
                <>
                  <Text style={styles.rotulo}>Professor</Text>
                  <View style={[styles.chips, { flexWrap: "wrap" }]}>
                    {[{ id: null as number | null, nome: "Tanto faz" }, ...horario.professores].map((p) => {
                      const ativo = p.id === professorId;
                      return (
                        <TouchableOpacity
                          key={p.id ?? "qualquer"}
                          style={[styles.chip, ativo && styles.chipAtivo]}
                          onPress={() => setProfessorId(p.id)}
                        >
                          <Text style={[styles.chipTexto, ativo && styles.chipTextoAtivo]}>{p.nome}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {!turma ? (
                <>
                  <Text style={styles.rotulo}>Observação para a secretaria (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    value={observacao}
                    onChangeText={setObservacao}
                    placeholder="Ex.: prefiro a sala do térreo"
                    placeholderTextColor={colors.textMuted}
                    maxLength={300}
                    multiline
                  />
                </>
              ) : null}

              <Text style={styles.aviso}>
                {turma
                  ? "1 crédito será usado. Cancelando com 24h ou mais de antecedência, ele volta para você."
                  : "O crédito fica reservado até a secretaria responder. Se o pedido for recusado, ele fica livre de novo."}
              </Text>
              {erro ? <Text style={styles.erro}>{erro}</Text> : null}
              <TouchableOpacity style={[styles.botao, enviando && { opacity: 0.6 }]} onPress={enviar} disabled={enviando}>
                {enviando ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.botaoTexto}>{turma ? "Confirmar agendamento" : "Enviar pedido"}</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity style={styles.botaoSecundario} onPress={onFechar}>
                <Text style={styles.botaoSecundarioTexto}>Voltar</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    conteudo: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 36 },
    rotulo: { color: colors.textSecondary, fontSize: 13, fontWeight: "700", marginTop: 14, marginBottom: 8 },
    chips: { flexDirection: "row", gap: 8, paddingRight: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.surfaceCard,
    },
    chipAtivo: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipTexto: { color: colors.text, fontSize: 13.5, fontWeight: "700" },
    chipTextoAtivo: { color: "#fff" },
    chipSub: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
    dia: {
      width: 62,
      paddingVertical: 9,
      alignItems: "center",
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.surfaceCard,
    },
    diaVazio: { opacity: 0.4 },
    diaSemana: { color: colors.textSecondary, fontSize: 11.5, fontWeight: "700", textTransform: "capitalize" },
    diaNumero: { color: colors.text, fontSize: 18, fontWeight: "800", marginTop: 2 },
    diaTitulo: { color: colors.text, fontSize: 15, fontWeight: "800", marginTop: 18, marginBottom: 10 },
    cartao: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 13,
      marginBottom: 10,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceCard,
      shadowColor: "#000",
      shadowOpacity: isDark ? 0.18 : 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
    hora: { color: colors.primary, fontSize: 16, fontWeight: "800", width: 52 },
    selo: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
    },
    seloTurma: { backgroundColor: isDark ? "rgba(16,185,129,.18)" : "#dcfce7" },
    seloLivre: { backgroundColor: colors.primaryLight },
    seloTexto: { fontSize: 11, fontWeight: "800" },
    detalhe: { color: colors.textSecondary, fontSize: 12.5, marginTop: 5 },
    botaoPequeno: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.primary },
    botaoPequenoTexto: { color: "#fff", fontWeight: "800", fontSize: 12.5 },
    legenda: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 10 },
    fundo: { flex: 1, backgroundColor: "rgba(0,0,0,.4)" },
    sheet: {
      padding: 20,
      paddingBottom: 30,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      backgroundColor: colors.surfaceCard,
    },
    sheetTitulo: { color: colors.text, fontSize: 18, fontWeight: "800", marginTop: 6, textAlign: "center" },
    sheetTexto: { color: colors.textSecondary, fontSize: 14, lineHeight: 20, marginTop: 8, textAlign: "center" },
    input: {
      minHeight: 64,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      color: colors.text,
      backgroundColor: colors.background,
      textAlignVertical: "top",
    },
    aviso: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 14, textAlign: "center" },
    erro: { color: colors.danger, fontSize: 13, marginTop: 10, textAlign: "center" },
    botao: {
      alignSelf: "stretch",
      alignItems: "center",
      marginTop: 16,
      paddingVertical: 14,
      borderRadius: 13,
      backgroundColor: colors.primary,
    },
    botaoTexto: { color: "#fff", fontWeight: "800", fontSize: 15 },
    botaoSecundario: { alignItems: "center", paddingVertical: 12, marginTop: 4 },
    botaoSecundarioTexto: { color: colors.textSecondary, fontWeight: "700" },
  });
