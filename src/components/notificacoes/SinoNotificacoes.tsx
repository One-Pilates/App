import { StyleProp, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useNotificacoesApp } from "@/contexts/NotificacoesContext";

import { tr, useIdioma } from "@/i18n";
/** Sininho com o número de notificações não lidas; abre a tela de notificações do perfil logado. */
export default function SinoNotificacoes({
  cor = "#fff",
  style,
}: {
  cor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const router = useRouter();
  const { naoLidas, rotaDaTela } = useNotificacoesApp();
  return (
    <TouchableOpacity
      onPress={() => router.push(rotaDaTela)}
      accessibilityLabel={naoLidas > 0 ? tr("x.notificacoes_nao_lidas", { v0: naoLidas }) : tr("x.notificacoes")}
      hitSlop={10}
      style={style}
    >
      <Feather name="bell" size={21} color={cor} />
      {naoLidas > 0 ? (
        <View
          style={{
            position: "absolute",
            top: -7,
            right: -9,
            minWidth: 18,
            height: 18,
            paddingHorizontal: 4,
            borderRadius: 9,
            backgroundColor: "#dc2626",
            borderWidth: 1.5,
            borderColor: "#fff",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{naoLidas > 9 ? "9+" : naoLidas}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}
