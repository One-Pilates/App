import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import api from "@/services/api";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";

import { tr, useIdioma } from "@/i18n";
export type PerfilFiltro = "professor" | "aluno";

export interface UsuarioResumo {
  id: number;
  nome: string;
  ativo: boolean;
}

interface Props {
  visible: boolean;
  perfil: PerfilFiltro;
  selecionadoId: number | null;
  onSelecionar: (usuario: UsuarioResumo) => void;
  onFechar: () => void;
  /** Mostra no topo uma opção para limpar a escolha (ex.: "Todos os alunos"). */
  opcaoTodos?: { rotulo: string; onEscolher: () => void };
}

const TAMANHO = 30;

/** Busca por nome nos endpoints de listagem paginada; inclui inativos (RN-NF03-05). */
async function buscarUsuarios(perfil: PerfilFiltro, nome: string): Promise<UsuarioResumo[]> {
  const params: Record<string, unknown> = { page: 0, size: TAMANHO, sort: "nome,asc" };
  if (nome.trim()) params.nome = nome.trim();
  const rota = perfil === "professor" ? "api/professores/paginacao" : "api/alunos/paginacao";
  const { data } = await api.get(rota, { params });
  const lista: { id: number; nome?: string; status?: boolean | null }[] =
    (perfil === "professor" ? data?.professores : data?.alunos) || [];
  return lista
    .filter((u) => u && typeof u.id === "number")
    .map((u) => ({ id: u.id, nome: u.nome || `#${u.id}`, ativo: u.status !== false }));
}

/** Bottom sheet "Escolher professor/aluno" do dashboard da gestão (RF-NF03-02 e 11). */
export default function UsuarioPickerSheet({
  visible,
  perfil,
  selecionadoId,
  onSelecionar,
  onFechar,
  opcaoTodos,
}: Props) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const [busca, setBusca] = useState("");
  const [lista, setLista] = useState<UsuarioResumo[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const versao = useRef(0);

  useEffect(() => {
    if (visible) setBusca("");
  }, [visible, perfil]);

  useEffect(() => {
    if (!visible) return;
    const minha = ++versao.current;
    const t = setTimeout(async () => {
      setCarregando(true);
      setErro("");
      try {
        const r = await buscarUsuarios(perfil, busca);
        if (minha === versao.current) setLista(r);
      } catch {
        if (minha === versao.current) {
          setLista([]);
          setErro(tr("x.nao_foi_possivel_carregar_a_lista"));
        }
      } finally {
        if (minha === versao.current) setCarregando(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [visible, perfil, busca]);

  const titulo = perfil === "professor" ? tr("x.escolher_professor") : tr("x.escolher_aluno");

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onFechar}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <TouchableOpacity style={styles.flex1} activeOpacity={1} onPress={onFechar} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.titulo}>{titulo}</Text>
            <TouchableOpacity onPress={onFechar} style={{ padding: 6 }} accessibilityLabel={tr("x.fechar")}>
              <Feather name="x" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.busca}>
            <Feather name="search" size={16} color={colors.textMuted} />
            <TextInput
              style={styles.buscaInput}
              value={busca}
              onChangeText={setBusca}
              placeholder={tr("x.buscar_por_nome_2")}
              placeholderTextColor={colors.inputPlaceholder}
              autoCorrect={false}
            />
            {carregando && <ActivityIndicator size="small" color={colors.primary} />}
          </View>

          <FlatList
            data={lista}
            keyExtractor={(u) => String(u.id)}
            keyboardShouldPersistTaps="handled"
            style={styles.lista}
            ListHeaderComponent={
              opcaoTodos && !busca.trim() ? (
                <TouchableOpacity
                  style={[styles.item, selecionadoId == null && styles.itemAtivo]}
                  onPress={() => {
                    opcaoTodos.onEscolher();
                    onFechar();
                  }}
                >
                  <Text style={styles.itemNome} numberOfLines={1}>{opcaoTodos.rotulo}</Text>
                  {selecionadoId == null && <Feather name="check" size={18} color={colors.primary} />}
                </TouchableOpacity>
              ) : undefined
            }
            ListEmptyComponent={
              carregando ? undefined : (
                <Text style={styles.vazio}>{erro || tr("x.nenhum_resultado")}</Text>
              )
            }
            renderItem={({ item }) => {
              const ativo = item.id === selecionadoId;
              return (
                <TouchableOpacity
                  style={[styles.item, ativo && styles.itemAtivo]}
                  onPress={() => {
                    onSelecionar(item);
                    onFechar();
                  }}
                >
                  <Text style={[styles.itemNome, !item.ativo && styles.itemInativo]} numberOfLines={1}>
                    {item.nome}
                  </Text>
                  {!item.ativo && (
                    <View style={styles.seloInativo}>
                      <Text style={styles.seloInativoTexto}>{tr("x.inativo")}</Text>
                    </View>
                  )}
                  {ativo && <Feather name="check" size={18} color={colors.primary} />}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </KeyboardAvoidingView>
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
      height: "75%",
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
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 10,
    },
    titulo: { fontSize: 17, fontWeight: "bold", color: colors.text },
    busca: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginHorizontal: 20,
      marginBottom: 8,
      paddingHorizontal: 12,
      borderWidth: 1.5,
      borderColor: colors.inputBorder,
      borderRadius: 12,
      backgroundColor: colors.inputBg,
    },
    buscaInput: { flex: 1, paddingVertical: 10, fontSize: 14, color: colors.inputText },
    lista: { paddingHorizontal: 12 },
    vazio: { textAlign: "center", color: colors.textMuted, paddingVertical: 24, fontSize: 13.5 },
    item: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 13,
      paddingHorizontal: 12,
      borderRadius: 12,
    },
    itemAtivo: { backgroundColor: colors.primaryLight },
    itemNome: { flex: 1, fontSize: 15, color: colors.text, fontWeight: "600" },
    itemInativo: { color: colors.textMuted },
    seloInativo: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 7,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    seloInativoTexto: { fontSize: 10.5, fontWeight: "bold", color: colors.textMuted },
  });
