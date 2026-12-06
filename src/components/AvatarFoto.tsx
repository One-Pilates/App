import React, { useState } from "react";
import { ActivityIndicator, Alert, Image, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme } from "@/contexts/ThemeContext";
import { useTranslation } from "react-i18next";
import { escolherImagem, type FonteImagem } from "@/utils/imagens";
import { anexarArquivo } from "@/utils/utils";
import { notify } from "@/utils/notify";
import { mensagemDeErro, urlFotoAluno } from "@/services/aluno";
import { iniciais } from "@/utils/studentUtils";

interface Props {
  nome: string;
  foto?: string | null;
  tamanho?: number;
  /** Sem estas funções o avatar só mostra a foto. */
  enviar?: (formData: FormData) => Promise<string>;
  remover?: () => Promise<unknown>;
  onAlterada?: (foto: string | null) => void;
}

/** Foto do aluno com botão de câmera: tirar foto, escolher da galeria ou remover. */
export default function AvatarFoto({ nome, foto, tamanho = 84, enviar, remover, onAlterada }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [enviando, setEnviando] = useState(false);
  const [versao, setVersao] = useState(0);
  const url = urlFotoAluno(foto);

  async function usar(fonte: FonteImagem) {
    if (!enviar) return;
    const asset = await escolherImagem(fonte, { quadrada: true, motivo: t("foto.motivoTrocar") });
    if (!asset) return;
    if (asset.fileSize && asset.fileSize > 10 * 1024 * 1024) {
      notify.warning(t("foto.max"));
      return;
    }
    setEnviando(true);
    try {
      const fd = new FormData();
      await anexarArquivo(fd, "arquivo", {
        uri: asset.uri,
        name: asset.fileName || "foto.jpg",
        type: asset.mimeType || "image/jpeg",
      });
      const nova = await enviar(fd);
      setVersao((v) => v + 1);
      onAlterada?.(nova);
      notify.success(t("foto.atualizada"));
    } catch (e) {
      notify.error(mensagemDeErro(e, t("foto.erroEnviar")));
    } finally {
      setEnviando(false);
    }
  }

  async function tirar() {
    if (!remover) return;
    setEnviando(true);
    try {
      await remover();
      onAlterada?.(null);
      notify.success(t("foto.removida"));
    } catch (e) {
      notify.error(mensagemDeErro(e, t("foto.erroRemover")));
    } finally {
      setEnviando(false);
    }
  }

  function abrirMenu() {
    const web = Platform.OS === "web";
    if (web && !(foto && remover)) {
      void usar("galeria");
      return;
    }
    const opcoes: { text: string; style?: "cancel" | "destructive"; onPress?: () => void }[] = web
      ? [{ text: t("foto.arquivo"), onPress: () => usar("galeria") }]
      : [
          { text: t("foto.tirar"), onPress: () => usar("camera") },
          { text: t("foto.galeria"), onPress: () => usar("galeria") },
        ];
    if (foto && remover) opcoes.push({ text: t("foto.remover"), style: "destructive", onPress: tirar });
    opcoes.push({ text: t("comum.cancelar"), style: "cancel" });
    Alert.alert(t("foto.titulo"), undefined, opcoes);
  }

  const raio = tamanho / 2;
  return (
    <View style={{ width: tamanho, height: tamanho }}>
      {url ? (
        <Image
          source={{ uri: `${url}?v=${versao}` }}
          style={{ width: tamanho, height: tamanho, borderRadius: raio, backgroundColor: colors.primaryLight }}
          accessibilityLabel={t("foto.de", { nome })}
        />
      ) : (
        <View style={[styles.iniciais, { width: tamanho, height: tamanho, borderRadius: raio, backgroundColor: colors.primaryLight }]}>
          <Text style={{ color: colors.primary, fontSize: tamanho * 0.36, fontWeight: "800" }}>{iniciais(nome)}</Text>
        </View>
      )}
      {enviar ? (
        <TouchableOpacity
          style={[styles.botao, { backgroundColor: colors.primary, borderColor: colors.background }]}
          onPress={abrirMenu}
          disabled={enviando}
          accessibilityLabel={t("foto.trocar")}
        >
          {enviando ? <ActivityIndicator size="small" color="#fff" /> : <Feather name="camera" size={14} color="#fff" />}
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  iniciais: { alignItems: "center", justifyContent: "center" },
  botao: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
