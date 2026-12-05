import React, { useCallback, useState } from "react";
import { Image, StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import { RelativePathString, useFocusEffect, useRouter } from "expo-router";
import SinoNotificacoes from "@/components/notificacoes/SinoNotificacoes";
import { useAuth } from "@/contexts/AuthContext";
import { alunoApi, urlFotoAluno } from "@/services/aluno";
import { urlApi } from "@/services/api";
import { tr, useIdioma } from "@/i18n";

function rotaPerfil(role?: string | null): RelativePathString {
  const r = (role || "").toUpperCase();
  if (r === "ALUNO") return "/(aluno)/perfil" as RelativePathString;
  if (r === "PROFESSOR") return "/(teacher)/perfil" as RelativePathString;
  return "/(secretary)/perfil" as RelativePathString;
}

function iniciais(nome?: string | null): string {
  const partes = (nome || "").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  return ((partes[0][0] || "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

/**
 * Canto superior direito: sininho de notificações e a foto de perfil (abre o perfil).
 * A foto é lida de novo sempre que a tela volta ao foco, para refletir uma troca recente.
 */
export default function AcoesTopo({
  cor = "#fff",
  fundoClaro = false,
  style,
}: {
  cor?: string;
  /** Cabeçalho branco: iniciais na cor do tema em vez de branco. */
  fundoClaro?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  useIdioma();
  const router = useRouter();
  const { user } = useAuth();
  const [uri, setUri] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);
  const ehAluno = (user?.role || "").toUpperCase() === "ALUNO";

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      setFalhou(false);
      if (!user) return;
      if (ehAluno) {
        alunoApi
          .perfil()
          .then((p) => ativo && setUri(urlFotoAluno(p.foto)))
          .catch(() => ativo && setUri(urlFotoAluno(user.foto)));
      } else {
        setUri(urlApi(`api/imagens/funcionarios/${user.id}?t=${Date.now()}`));
      }
      return () => {
        ativo = false;
      };
    }, [user, ehAluno]),
  );

  return (
    <View style={[styles.linha, style]}>
      <SinoNotificacoes cor={cor} />
      <TouchableOpacity
        onPress={() => router.push(rotaPerfil(user?.role))}
        accessibilityRole="button"
        accessibilityLabel={tr("x.abrir_meu_perfil")}
        hitSlop={8}
        style={[styles.avatar, { borderColor: cor }, fundoClaro && { backgroundColor: "transparent" }]}
      >
        {uri && !falhou ? (
          <Image source={{ uri }} style={styles.foto} onError={() => setFalhou(true)} />
        ) : (
          <Text style={[styles.iniciais, fundoClaro && { color: cor }]}>{iniciais(user?.nome)}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  foto: { width: "100%", height: "100%" },
  iniciais: { color: "#fff", fontSize: 13, fontWeight: "800" },
});
