import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
} from "react-native";

import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";

import AsyncStorage from "@react-native-async-storage/async-storage";

import api, { urlApi } from "@/services/api";

import { useAuth } from "@/contexts/AuthContext";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";

import { notify } from "@/utils/notify";

import { formatarTelefone } from "@/utils/utils";

import { tr, useIdioma } from "@/i18n";
interface Secretaria {
  id: number;
  nome: string;
  email: string;
  cargo?: string;
  telefone?: string;
  status: boolean;
  foto?: string | null;
}

export default function GerenciamentoSecretaria() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const isAdmin = (user?.role || "").toUpperCase() === "ADMINISTRADOR";

  const [secretarias, setSecretarias] = useState<Secretaria[]>([]);

  const [loading, setLoading] = useState(true);

  const [busca, setBusca] = useState("");

  const [token, setToken] = useState<string | null>(null);

  const mountTs = useRef(Date.now()).current;

  useEffect(() => {
    void AsyncStorage.getItem("token").then((t) =>
      setToken(t ? t.replace(/^"|"$/g, "") : null),
    );
  }, []);

  const fetchSecretarias = useCallback(async () => {
    setLoading(true);

    try {
      const response = await api.get("api/secretarias");

      const data = response.data || [];

      const lista: Secretaria[] = Array.isArray(data)
        ? data
        : data.secretarias || [];

      setSecretarias(lista);
    } catch (error) {
      console.warn("Aviso ao buscar secretarias:", error);

      notify.error(tr("x.nao_foi_possivel_carregar_as_secretarias"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSecretarias();
  }, [fetchSecretarias]);

  // Recarrega ao voltar para a tela (ex.: após cadastrar secretária).

  const primeiroFoco = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (primeiroFoco.current) {
        primeiroFoco.current = false;

        return;
      }

      void fetchSecretarias();
    }, [fetchSecretarias]),
  );

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    if (!termo) return secretarias;

    return secretarias.filter((s) =>
      (s.nome || "").toLowerCase().includes(termo),
    );
  }, [secretarias, busca]);

  function deletarSecretaria(sec: Secretaria) {
    Alert.alert(
      tr("x.excluir_secretaria"),

      tr("x.deseja_excluir_ela_sera_removida_permanent", { v0: sec.nome }),

      [
        { text: tr("x.cancelar"), style: "cancel" },

        {
          text: tr("x.excluir"),

          style: "destructive",

          onPress: async () => {
            try {
              await api.delete(`api/secretarias/${sec.id}`);

              setSecretarias((prev) => prev.filter((s) => s.id !== sec.id));

              notify.success(tr("x.secretaria_deletada_com_sucesso"));
            } catch (error) {
              console.warn("Aviso ao deletar secretaria:", error);

              notify.error(tr("x.nao_foi_possivel_deletar_a_secretaria"));
            }
          },
        },
      ],
    );
  }

  function alterarStatus(sec: Secretaria) {
    const novoStatus = !sec.status;


    Alert.alert(tr("x.alterar_status"), novoStatus ? tr("x.confirma_ativar_secretaria") : tr("x.confirma_desativar_secretaria"), [
      { text: tr("x.cancelar"), style: "cancel" },

      {
        text: novoStatus ? tr("x.sim_ativar") : tr("x.sim_desativar"),

        onPress: async () => {
          try {
            await api.patch(`api/secretarias/${sec.id}`, {
              status: novoStatus,
            });

            setSecretarias((prev) =>
              prev.map((s) =>
                s.id === sec.id ? { ...s, status: novoStatus } : s,
              ),
            );

            notify.success(
              novoStatus ? tr("x.secretaria_ativada") : tr("x.secretaria_desativada"),
            );
          } catch (error) {
            console.warn("Aviso ao alterar status:", error);

            notify.error(tr("x.nao_foi_possivel_alterar_o_status_2"));
          }
        },
      },
    ]);
  }

  const renderItem = ({ item }: { item: Secretaria }) => {
    const fotoUri = item.foto
      ? urlApi(`api/imagens/funcionarios/${item.id}?t=${mountTs}`)
      : null;

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          {fotoUri ? (
            <Image
              source={{
                uri: fotoUri,

                headers: token
                  ? { Authorization: `Bearer ${token}` }
                  : undefined,
              }}
              style={styles.avatarImg}
            />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {item.nome?.charAt(0)?.toUpperCase()}
              </Text>
            </View>
          )}

          <View style={styles.headInfo}>
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: "/(secretary)/perfilView/[tipo]/[id]",

                  params: { tipo: "secretaria", id: String(item.id) },
                })
              }
            >
              <Text style={styles.name} numberOfLines={1}>
                {item.nome}
              </Text>
            </TouchableOpacity>

            <Text style={styles.cargo}>{item.cargo || tr("x.secretaria")}</Text>

            <View
              style={[
                styles.statusBadge,
                item.status ? styles.statusActive : styles.statusInactive,
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  item.status
                    ? styles.statusTextActive
                    : styles.statusTextInactive,
                ]}
              >
                {item.status ? tr("x.ativo") : tr("x.inativo")}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.contactRow}>
          <Feather name="phone" size={14} color={colors.textMuted} />

          <Text style={styles.contactText}>
            {formatarTelefone(item.telefone) || tr("x.sem_telefone")}
          </Text>
        </View>

        <View style={styles.contactRow}>
          <Feather name="mail" size={14} color={colors.textMuted} />

          <Text style={styles.contactText} numberOfLines={1}>
            {item.email}
          </Text>
        </View>

        {isAdmin && (
          <View style={styles.footerRow}>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                item.status ? styles.actionActive : styles.actionInactive,
              ]}
              onPress={() => alterarStatus(item)}
            >
              <Feather
                name={item.status ? "user-check" : "user-x"}
                size={18}
                color={item.status ? "#059669" : "#e11d48"}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => deletarSecretaria(item)}
            >
              <Feather name="trash-2" size={18} color="#e11d48" />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top > 0 ? insets.top + 6 : 14 }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Feather name="arrow-left" size={22} color={colors.text} />
          </TouchableOpacity>

          <Text style={styles.title}>{tr("x.secretarias")}</Text>

          {isAdmin && (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() =>
                router.push({
                  pathname: "/(secretary)/colaborador/cadastrar/[role]",
                  params: { role: "SECRETARIA" },
                })
              }
            >
              <Feather name="plus" size={16} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.searchContainer}>
          <Feather name="search" size={20} color={colors.textSecondary} />

          <TextInput
            style={styles.searchInput}
            placeholder={tr("x.buscar_por_nome")}
            placeholderTextColor={colors.inputPlaceholder}
            value={busca}
            onChangeText={setBusca}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filtradas}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Feather name="users" size={28} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>{tr("x.nenhuma_secretaria_encontrada")}</Text>
              <Text style={styles.emptySubtitle}>
                {tr("x.tente_buscar_por_outro_nome_ou_2")}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background },

    header: {
      paddingHorizontal: 16,
      paddingBottom: 10,
      backgroundColor: colors.surfaceCard,
      borderBottomWidth: 1,
      borderColor: colors.border,
    },

    headerTop: { flexDirection: "row", alignItems: "center", marginBottom: 10 },

    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },

    title: { fontSize: 22, fontWeight: "800", color: colors.text, flex: 1 },

    addButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.primary,
      justifyContent: "center",
      alignItems: "center",
    },

    searchContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.inputBg,
      borderRadius: 10,
      paddingHorizontal: 14,
      height: 44,
      borderWidth: 1,
      borderColor: colors.inputBorder,
    },

    searchInput: { flex: 1, marginLeft: 10, fontSize: 15, color: colors.inputText },

    listContent: { padding: 16, paddingBottom: 32 },

    emptyContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 48,
      paddingHorizontal: 24,
    },
    emptyIconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primaryLight,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 14,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 6,
    },
    emptySubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 18,
    },

    card: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 18,
      padding: 18,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 8,
      elevation: 2,
    },

    cardTop: { flexDirection: "row", alignItems: "center", marginBottom: 14 },

    avatar: {
      width: 64,
      height: 64,
      borderRadius: 16,
      backgroundColor: colors.primaryLight,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 16,
    },

    avatarImg: {
      width: 64,
      height: 64,
      borderRadius: 16,
      marginRight: 16,
      backgroundColor: colors.primaryLight,
    },

    avatarText: { fontSize: 26, fontWeight: "bold", color: colors.primary },

    headInfo: { flex: 1, gap: 3 },

    name: { fontSize: 18, fontWeight: "bold", color: colors.text },

    cargo: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },

    statusBadge: {
      alignSelf: "flex-start",
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 12,
      borderWidth: 1,
      marginTop: 4,
    },

    statusActive: {
      backgroundColor: isDark ? "rgba(34, 197, 94, 0.15)" : "#ecfdf5",
      borderColor: isDark ? "rgba(34, 197, 94, 0.3)" : "#d1fae5",
    },

    statusInactive: {
      backgroundColor: isDark ? "rgba(239, 68, 68, 0.15)" : "#fff1f2",
      borderColor: isDark ? "rgba(239, 68, 68, 0.3)" : "#ffe4e6",
    },

    statusText: {
      fontSize: 10,
      fontWeight: "bold",
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },

    statusTextActive: { color: isDark ? "#4ade80" : "#047857" },

    statusTextInactive: { color: isDark ? "#f87171" : "#be123c" },

    contactRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 6,
    },

    contactText: { fontSize: 14, color: colors.textSecondary, fontWeight: "500", flex: 1 },

    footerRow: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 10,
      marginTop: 14,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },

    actionBtn: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },

    actionActive: {
      backgroundColor: isDark ? "rgba(34, 197, 94, 0.15)" : "#ecfdf5",
      borderColor: isDark ? "rgba(34, 197, 94, 0.3)" : "#d1fae5",
    },

    actionInactive: {
      backgroundColor: isDark ? "rgba(239, 68, 68, 0.15)" : "#fff1f2",
      borderColor: isDark ? "rgba(239, 68, 68, 0.3)" : "#ffe4e6",
    },
  });
