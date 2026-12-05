import { Alert, Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { notify } from "@/utils/notify";
import i18n from "@/i18n";

export type FonteImagem = "camera" | "galeria";

interface Opcoes {
  /** Recorte quadrado (foto de perfil). */
  quadrada?: boolean;
  /** Texto do aviso quando a permissão é negada. */
  motivo: string;
}

/**
 * Abre a câmera ou a galeria, pedindo a permissão na hora. Devolve null se a pessoa cancelar ou negar.
 * Funciona no Expo Go; no navegador a "câmera" abre o seletor de arquivos.
 */
export async function escolherImagem(fonte: FonteImagem, { quadrada, motivo }: Opcoes) {
  const perm =
    fonte === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    notify.warning(i18n.t(fonte === "camera" ? "foto.semCamera" : "foto.semGaleria", { motivo }));
    return null;
  }
  const opcoes: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: !!quadrada,
    aspect: quadrada ? [1, 1] : undefined,
    quality: 0.8,
  };
  const r =
    fonte === "camera" ? await ImagePicker.launchCameraAsync(opcoes) : await ImagePicker.launchImageLibraryAsync(opcoes);
  if (r.canceled || !r.assets?.length) return null;
  return r.assets[0];
}

/**
 * Pergunta "Tirar foto" ou "Escolher da galeria". No navegador vai direto para a galeria (computador
 * normalmente não tem câmera útil para isso).
 */
export function perguntarFonteImagem(titulo: string): Promise<FonteImagem | null> {
  if (Platform.OS === "web") return Promise.resolve("galeria");
  return new Promise((resolve) => {
    Alert.alert(
      titulo,
      undefined,
      [
        { text: i18n.t("foto.tirar"), onPress: () => resolve("camera") },
        { text: i18n.t("foto.galeria"), onPress: () => resolve("galeria") },
        { text: i18n.t("comum.cancelar"), style: "cancel", onPress: () => resolve(null) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}
