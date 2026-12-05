import React, { useEffect, useState } from "react";
import { Image, StyleProp, View, ViewStyle } from "react-native";
import { urlFotoAluno } from "@/services/aluno";

/**
 * Avatar redondo de listas: mostra a foto do aluno quando ela existe e carrega;
 * senão mostra o conteúdo recebido (normalmente as iniciais).
 */
export default function FotoOuIniciais({
  foto,
  style,
  children,
}: {
  foto?: string | null;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const uri = urlFotoAluno(foto);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => setFalhou(false), [uri]);

  return (
    <View style={[style, { overflow: "hidden" }]}>
      {uri && !falhou ? (
        <Image source={{ uri }} style={{ width: "100%", height: "100%" }} onError={() => setFalhou(true)} />
      ) : (
        children
      )}
    </View>
  );
}
