import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";
import DiagnosticoFormSheet from "@/components/saude/DiagnosticoFormSheet";
import { notify } from "@/utils/notify";
import { linkPermitido } from "@/services/evidencias";
import {
  Diagnostico,
  EvidenciaSalva,
  dataCurta,
  nomeOrigem,
  nomeRegiao,
  saudeApi,
} from "@/services/saude";

import { tr, useIdioma } from "@/i18n";
interface Props {
  alunoId: number;
  /** A lista de evidências salvas só é liberada pelo backend para administrador e professor. */
  podeVerEvidencias: boolean;
}


/**
 * Diagnósticos estruturados e evidências salvas do aluno, no perfil visto pela gestão.
 * Dados sensíveis (LGPD): nada é registrado no console.
 */
export default function SaudeAlunoSecao({ alunoId, podeVerEvidencias }: Props) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const [diagnosticos, setDiagnosticos] = useState<Diagnostico[]>([]);
  const [evidencias, setEvidencias] = useState<EvidenciaSalva[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<Diagnostico | null>(null);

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
      setErro(tr("x.nao_foi_possivel_carregar_os_dados_4"));
    } finally {
      setCarregando(false);
    }
  }, [alunoId, podeVerEvidencias]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const ativos = diagnosticos.filter((d) => d.ativo !== false);
  const inativos = diagnosticos.filter((d) => d.ativo === false);

  function abrirNovo() {
    setEditando(null);
    setFormAberto(true);
  }

  function abrirEdicao(d: Diagnostico) {
    setEditando(d);
    setFormAberto(true);
  }

  async function alternarAtivo(d: Diagnostico) {
    try {
      await saudeApi.atualizarDiagnostico(alunoId, d.id, { ativo: d.ativo === false });
      void carregar();
    } catch {
      notify.error(tr("x.nao_foi_possivel_alterar_o_diagnostico"));
    }
  }

  function excluir(d: Diagnostico) {
    Alert.alert(tr("x.excluir_diagnostico"), tr("x.sera_removido_da_ficha_do_aluno", { v0: d.condicao }), [
      { text: tr("x.cancelar"), style: "cancel" },
      {
        text: tr("x.excluir"),
        style: "destructive",
        onPress: async () => {
          try {
            await saudeApi.excluirDiagnostico(alunoId, d.id);
            notify.success(tr("x.diagnostico_excluido"));
            void carregar();
          } catch {
            notify.error(tr("x.nao_foi_possivel_excluir_o_diagnostico"));
          }
        },
      },
    ]);
  }

  function removerEvidencia(e: EvidenciaSalva) {
    Alert.alert(tr("x.remover_estudo_salvo"), "O estudo deixa de aparecer na ficha do aluno.", [
      { text: tr("x.cancelar"), style: "cancel" },
      {
        text: tr("x.remover"),
        style: "destructive",
        onPress: async () => {
          try {
            await saudeApi.removerEvidencia(alunoId, e.id);
            void carregar();
          } catch {
            notify.error(tr("x.nao_foi_possivel_remover_o_estudo"));
          }
        },
      },
    ]);
  }

  function abrirLink(link: string) {
    if (!linkPermitido(link)) return;
    Linking.openURL(link).catch(() => notify.error(tr("x.nao_foi_possivel_abrir_o_link")));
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
              <Text style={styles.seloInativoTexto}>{tr("x.resolvido")}</Text>
            </View>
          )}
        </View>
        {!!detalhes && <Text style={styles.itemMeta}>{detalhes}</Text>}
        {!!d.descricao && <Text style={styles.itemTexto}>{d.descricao}</Text>}
        {!!registro && <Text style={styles.itemRodape}>{tr("x.registrado_por")} {registro}</Text>}
        <View style={styles.acoes}>
          <TouchableOpacity style={styles.acao} onPress={() => abrirEdicao(d)}>
            <Feather name="edit-2" size={13} color={colors.primary} />
            <Text style={styles.acaoTexto}>{tr("x.editar")}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.acao} onPress={() => alternarAtivo(d)}>
            <Feather name={inativo ? "rotate-ccw" : "check-circle"} size={13} color={colors.primary} />
            <Text style={styles.acaoTexto}>{inativo ? tr("x.reativar") : tr("x.marcar_resolvido")}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.acaoPerigo} onPress={() => excluir(d)} accessibilityLabel={tr("x.excluir")}>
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
          <Text style={[styles.cardTitle, styles.flex1]}>{tr("x.diagnosticos")}</Text>
          <TouchableOpacity style={styles.btnNovo} onPress={abrirNovo} accessibilityLabel={tr("x.novo_diagnostico")}>
            <Feather name="plus" size={14} color="#fff" />
            <Text style={styles.btnNovoTexto}>{tr("x.novo")}</Text>
          </TouchableOpacity>
        </View>

        {carregando ? (
          <ActivityIndicator color={colors.primary} style={{ paddingVertical: 12 }} />
        ) : erro ? (
          <TouchableOpacity onPress={carregar}>
            <Text style={styles.erro}>{erro} Toque para tentar de novo.</Text>
          </TouchableOpacity>
        ) : diagnosticos.length === 0 ? (
          <Text style={styles.vazio}>{tr("x.nenhum_diagnostico_registrado")}</Text>
        ) : (
          <>
            {ativos.map(renderDiagnostico)}
            {inativos.length > 0 && <Text style={styles.subtitulo}>{tr("x.historico")}</Text>}
            {inativos.map(renderDiagnostico)}
          </>
        )}
      </View>

      {podeVerEvidencias && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Feather name="bookmark" size={18} color={colors.primary} />
            <Text style={styles.cardTitle}>{tr("x.evidencias_salvas")}</Text>
          </View>
          {carregando ? (
            <ActivityIndicator color={colors.primary} style={{ paddingVertical: 12 }} />
          ) : evidencias.length === 0 ? (
            <Text style={styles.vazio}>
              {tr("x.nenhum_estudo_salvo_o_professor_salva")}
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
                  {tr("x.salvo_por")} {[e.salvoPor, dataCurta(e.salvoEm)].filter(Boolean).join(" em ")}
                </Text>
                <View style={styles.acoes}>
                  <TouchableOpacity
                    style={styles.acao}
                    onPress={() => abrirLink(e.link)}
                    accessibilityRole="link"
                    accessibilityLabel={`Abrir o estudo ${e.titulo}`}
                  >
                    <Feather name="external-link" size={13} color={colors.primary} />
                    <Text style={styles.acaoTexto}>{tr("x.abrir_estudo")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.acaoPerigo} onPress={() => removerEvidencia(e)} accessibilityLabel={tr("x.remover")}>
                    <Feather name="trash-2" size={13} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      )}

      <DiagnosticoFormSheet
        visible={formAberto}
        alunoId={alunoId}
        editando={editando}
        onFechar={() => setFormAberto(false)}
        onSalvo={() => {
          setFormAberto(false);
          void carregar();
        }}
      />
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
  });
