import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";
import { notify } from "@/utils/notify";
import { mensagemDeErro } from "@/services/aluno";
import { creditosApi, type CreditoModalidade } from "@/services/creditos";
import CreditoCard from "@/components/creditos/CreditoCard";

import { tr, useIdioma } from "@/i18n";
/**
 * Créditos de aula do aluno no perfil (admin e secretária): ver por modalidade e ajustar o saldo com - / +
 * ou digitando o número. O crédito só vale para a própria modalidade.
 */
export default function CreditosAlunoSecao({ alunoId }: { alunoId: number }) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const [lista, setLista] = useState<CreditoModalidade[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [mostrarTodas, setMostrarTodas] = useState(false);
  const [rascunho, setRascunho] = useState<Record<number, string>>({});
  const [salvando, setSalvando] = useState<number | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro("");
    try {
      setLista(await creditosApi.doAluno(alunoId));
    } catch (e) {
      setErro(mensagemDeErro(e, "Não foi possível carregar os créditos."));
    } finally {
      setCarregando(false);
    }
  }, [alunoId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const comMovimento = lista.filter((c) => c.restantes !== 0 || c.utilizados > 0 || c.agendados > 0);
  const visiveis = mostrarTodas || comMovimento.length === 0 ? lista : comMovimento;
  const ocultas = lista.length - comMovimento.length;

  function valorEditado(c: CreditoModalidade) {
    const r = rascunho[c.especialidadeId];
    return r ?? String(Math.max(c.restantes, 0));
  }

  function mudar(c: CreditoModalidade, delta: number) {
    const atual = parseInt(valorEditado(c), 10) || 0;
    setRascunho((s) => ({ ...s, [c.especialidadeId]: String(Math.max(0, atual + delta)) }));
  }

  async function salvar(c: CreditoModalidade) {
    const texto = valorEditado(c).trim();
    const aulas = Number(texto);
    if (!/^\d+$/.test(texto) || !Number.isInteger(aulas)) {
      notify.error(tr("x.informe_um_numero_inteiro_de_creditos"));
      return;
    }
    setSalvando(c.especialidadeId);
    try {
      await creditosApi.definirSaldo(alunoId, c.especialidadeId, aulas);
      setLista((l) => l.map((x) => (x.especialidadeId === c.especialidadeId ? { ...x, restantes: aulas } : x)));
      setRascunho((s) => {
        const { [c.especialidadeId]: _, ...resto } = s;
        return resto;
      });
      notify.success(`${c.especialidade}: ${aulas} ${aulas === 1 ? tr("x.credito") : tr("x.creditos")}.`);
    } catch (e) {
      notify.error(mensagemDeErro(e, "Não foi possível salvar os créditos."));
    } finally {
      setSalvando(null);
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Feather name="credit-card" size={18} color={colors.primary} />
        <Text style={styles.cardTitle}>{tr("x.creditos_de_aula")}</Text>
      </View>
      <Text style={styles.dica}>
        {tr("x.cada_credito_vale_so_para_a")}
      </Text>

      {carregando ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />
      ) : erro ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.erro}>{erro}</Text>
          <TouchableOpacity onPress={carregar}>
            <Text style={styles.link}>{tr("x.tentar_de_novo")}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {visiveis.map((c) => {
            const editado = rascunho[c.especialidadeId] !== undefined;
            const ocupado = salvando === c.especialidadeId;
            return (
              <CreditoCard key={c.especialidadeId} credito={c}>
                <View style={styles.editor}>
                  <Text style={styles.editorRotulo}>{tr("x.saldo")}</Text>
                  <TouchableOpacity
                    style={styles.passo}
                    onPress={() => mudar(c, -1)}
                    accessibilityLabel={tr("x.tirar_um_credito_de", { v0: c.especialidade })}
                    disabled={ocupado}
                  >
                    <Feather name="minus" size={16} color={colors.text} />
                  </TouchableOpacity>
                  <TextInput
                    style={styles.campo}
                    value={valorEditado(c)}
                    onChangeText={(t) =>
                      setRascunho((s) => ({ ...s, [c.especialidadeId]: t.replace(/[^0-9]/g, "") }))
                    }
                    keyboardType="number-pad"
                    maxLength={4}
                    accessibilityLabel={tr("x.creditos_de", { v0: c.especialidade })}
                    editable={!ocupado}
                  />
                  <TouchableOpacity
                    style={styles.passo}
                    onPress={() => mudar(c, 1)}
                    accessibilityLabel={tr("x.adicionar_um_credito_de", { v0: c.especialidade })}
                    disabled={ocupado}
                  >
                    <Feather name="plus" size={16} color={colors.text} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.salvar, !editado && styles.salvarInativo]}
                    onPress={() => salvar(c)}
                    disabled={!editado || ocupado}
                  >
                    {ocupado ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.salvarTexto}>{tr("x.salvar")}</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </CreditoCard>
            );
          })}

          {comMovimento.length > 0 && ocultas > 0 ? (
            <TouchableOpacity style={styles.mostrar} onPress={() => setMostrarTodas((v) => !v)}>
              <Feather name={mostrarTodas ? "chevron-up" : "plus-circle"} size={15} color={colors.primary} />
              <Text style={styles.link}>
                {mostrarTodas ? tr("x.mostrar_so_as_modalidades_com_creditos") : tr("x.dar_creditos_em_outra_modalidade", { v0: ocultas })}
              </Text>
            </TouchableOpacity>
          ) : null}
        </>
      )}
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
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
      marginBottom: 10,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    cardTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginLeft: 8 },
    dica: { fontSize: 12.5, color: colors.textSecondary, lineHeight: 18, marginBottom: 12 },
    erro: { fontSize: 13.5, color: colors.danger, lineHeight: 20 },
    link: { color: colors.primary, fontWeight: "700", fontSize: 13 },
    editor: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 14,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    editorRotulo: { flex: 1, fontSize: 13, fontWeight: "700", color: colors.textSecondary },
    passo: {
      width: 34,
      height: 34,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceSubtle,
    },
    campo: {
      width: 52,
      height: 36,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      color: colors.inputText,
      textAlign: "center",
      fontSize: 15,
      fontWeight: "800",
      paddingVertical: 0,
    },
    salvar: {
      minWidth: 70,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
    },
    salvarInativo: { opacity: 0.4 },
    salvarTexto: { color: "#fff", fontWeight: "800", fontSize: 13 },
    mostrar: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6 },
  });
