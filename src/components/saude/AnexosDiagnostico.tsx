import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import api, { normalizeToken, urlApi } from "@/services/api";
import { mensagemDeErro } from "@/services/aluno";
import { saudeApi, type AnexoDiagnostico } from "@/services/saude";
import { escolherImagem, type FonteImagem } from "@/utils/imagens";
import { anexarArquivo } from "@/utils/utils";
import { notify } from "@/utils/notify";

import { tr, useIdioma } from "@/i18n";
const LIMITE_MB = 10;

async function cabecalhoAuth(): Promise<Record<string, string>> {
  const token = normalizeToken(await AsyncStorage.getItem("token"));
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function tamanhoLegivel(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Exames e laudos de um diagnóstico: tirar foto, escolher da galeria ou anexar PDF, e abrir ou remover.
 * Dado de saúde: o arquivo vem do servidor só com o token, não fica em cache de imagem pública e a cópia
 * baixada para abrir o PDF é apagada depois.
 */
export default function AnexosDiagnostico({ alunoId, diagnosticoId }: { alunoId: number; diagnosticoId: number }) {
  const { colors } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors), [colors]);
  const [anexos, setAnexos] = useState<AnexoDiagnostico[] | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [abrindo, setAbrindo] = useState<number | null>(null);
  const [previa, setPrevia] = useState<{ uri: string; headers: Record<string, string>; nome: string } | null>(null);

  const carregar = useCallback(async () => {
    try {
      setAnexos(await saudeApi.anexos(alunoId, diagnosticoId));
    } catch (e) {
      setAnexos([]);
      notify.error(mensagemDeErro(e, "Não foi possível carregar os anexos."));
    }
  }, [alunoId, diagnosticoId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function enviar(arquivo: { uri: string; name: string; type: string; size?: number | null }) {
    if (arquivo.size && arquivo.size > LIMITE_MB * 1024 * 1024) {
      notify.warning(tr("x.o_arquivo_deve_ter_no_maximo", { v0: LIMITE_MB }));
      return;
    }
    setEnviando(true);
    try {
      const fd = new FormData();
      await anexarArquivo(fd, "arquivo", arquivo);
      await saudeApi.enviarAnexo(alunoId, diagnosticoId, fd);
      notify.success(tr("x.anexo_adicionado"));
      carregar();
    } catch (e) {
      notify.error(mensagemDeErro(e, "Não foi possível anexar o arquivo."));
    } finally {
      setEnviando(false);
    }
  }

  async function porImagem(fonte: FonteImagem) {
    const asset = await escolherImagem(fonte, { motivo: tr("x.anexar_o_exame") });
    if (!asset) return;
    await enviar({
      uri: asset.uri,
      name: asset.fileName || `exame-${Date.now()}.jpg`,
      type: asset.mimeType || "image/jpeg",
      size: asset.fileSize,
    });
  }

  async function porDocumento() {
    const r = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/*"],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (r.canceled || !r.assets?.length) return;
    const a = r.assets[0];
    await enviar({ uri: a.uri, name: a.name, type: a.mimeType || "application/pdf", size: a.size });
  }

  async function abrir(a: AnexoDiagnostico) {
    const caminho = saudeApi.caminhoArquivoAnexo(alunoId, diagnosticoId, a.id);
    setAbrindo(a.id);
    try {
      if (Platform.OS === "web") {
        const r = await api.get<Blob>(caminho, { responseType: "blob" });
        const url = URL.createObjectURL(r.data);
        window.open(url, "_blank", "noopener");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        return;
      }
      const headers = await cabecalhoAuth();
      const url = urlApi(`${caminho}`);
      if (a.tipo.startsWith("image/")) {
        setPrevia({ uri: url, headers, nome: a.nome });
        return;
      }
      // PDF: baixa para o cache, abre no leitor do celular e apaga a cópia
      const destino = new File(Paths.cache, `anexo-${a.id}.pdf`);
      const arquivo = await File.downloadFileAsync(url, destino, { headers, idempotent: true });
      try {
        await Sharing.shareAsync(arquivo.uri, { mimeType: a.tipo, UTI: "com.adobe.pdf", dialogTitle: a.nome });
      } finally {
        try {
          arquivo.delete();
        } catch {
          // a cópia já foi apagada
        }
      }
    } catch (e) {
      notify.error(mensagemDeErro(e, "Não foi possível abrir o anexo."));
    } finally {
      setAbrindo(null);
    }
  }

  function remover(a: AnexoDiagnostico) {
    Alert.alert(tr("x.remover_anexo"), tr("x.sera_apagado_do_servidor", { v0: a.nome }), [
      { text: tr("x.cancelar"), style: "cancel" },
      {
        text: tr("x.remover"),
        style: "destructive",
        onPress: async () => {
          try {
            await saudeApi.excluirAnexo(alunoId, diagnosticoId, a.id);
            notify.success(tr("x.anexo_removido"));
            carregar();
          } catch (e) {
            notify.error(mensagemDeErro(e, "Não foi possível remover o anexo."));
          }
        },
      },
    ]);
  }

  return (
    <View>
      <Text style={styles.titulo}>{tr("x.exames_e_laudos")}</Text>
      <Text style={styles.ajuda}>{tr("x.foto_ou_pdf_ate")} {LIMITE_MB} MB. Só a equipe que atende o aluno vê.</Text>

      <View style={styles.acoes}>
        <BotaoAcao icone="camera" texto={tr("x.camera")} onPress={() => porImagem("camera")} styles={styles} cor={colors.primary} desativado={enviando} />
        <BotaoAcao icone="image" texto={tr("x.galeria")} onPress={() => porImagem("galeria")} styles={styles} cor={colors.primary} desativado={enviando} />
        <BotaoAcao icone="file-text" texto="PDF" onPress={porDocumento} styles={styles} cor={colors.primary} desativado={enviando} />
      </View>
      {enviando ? (
        <View style={styles.enviando}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.ajuda}>{tr("x.enviando")}</Text>
        </View>
      ) : null}

      {anexos === null ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: 10 }} />
      ) : anexos.length === 0 ? (
        <Text style={styles.vazio}>{tr("x.nenhum_exame_anexado")}</Text>
      ) : (
        anexos.map((a) => (
          <View key={a.id} style={styles.item}>
            <TouchableOpacity style={styles.itemAbrir} onPress={() => abrir(a)} accessibilityLabel={`Abrir ${a.nome}`}>
              <Feather name={a.tipo === "application/pdf" ? "file-text" : "image"} size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemNome} numberOfLines={1}>{a.nome}</Text>
                <Text style={styles.itemInfo}>
                  {tamanhoLegivel(a.tamanho)}
                  {a.criadoPor ? ` · ${a.criadoPor}` : ""}
                </Text>
              </View>
              {abrindo === a.id ? <ActivityIndicator size="small" color={colors.primary} /> : null}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => remover(a)} hitSlop={10} accessibilityLabel={`Remover ${a.nome}`}>
              <Feather name="trash-2" size={17} color={colors.danger} />
            </TouchableOpacity>
          </View>
        ))
      )}

      <Modal visible={!!previa} transparent animationType="fade" onRequestClose={() => setPrevia(null)}>
        <Pressable style={styles.previaFundo} onPress={() => setPrevia(null)}>
          {previa ? (
            <>
              <Image source={{ uri: previa.uri, headers: previa.headers }} style={styles.previaImagem} resizeMode="contain" />
              <Text style={styles.previaNome}>{previa.nome} · toque para fechar</Text>
            </>
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}

function BotaoAcao({
  icone,
  texto,
  onPress,
  styles,
  cor,
  desativado,
}: {
  icone: React.ComponentProps<typeof Feather>["name"];
  texto: string;
  onPress: () => void;
  styles: ReturnType<typeof getStyles>;
  cor: string;
  desativado: boolean;
}) {
  return (
    <TouchableOpacity style={[styles.acao, desativado && { opacity: 0.5 }]} onPress={onPress} disabled={desativado}>
      <Feather name={icone} size={16} color={cor} />
      <Text style={[styles.acaoTexto, { color: cor }]}>{texto}</Text>
    </TouchableOpacity>
  );
}

const getStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    titulo: { fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginTop: 16 },
    ajuda: { fontSize: 12, color: colors.textMuted, marginTop: 3 },
    acoes: { flexDirection: "row", gap: 8, marginTop: 10 },
    acao: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: colors.primary,
    },
    acaoTexto: { fontSize: 13, fontWeight: "700" },
    enviando: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
    vazio: { fontSize: 13, color: colors.textMuted, marginTop: 10 },
    item: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: 8,
      padding: 11,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceCard,
    },
    itemAbrir: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
    itemNome: { fontSize: 14, fontWeight: "600", color: colors.text },
    itemInfo: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    previaFundo: { flex: 1, backgroundColor: "rgba(0,0,0,.92)", alignItems: "center", justifyContent: "center", padding: 12 },
    previaImagem: { width: "100%", height: "85%" },
    previaNome: { color: "#fff", marginTop: 10, fontSize: 13 },
  });
