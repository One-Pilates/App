import React from "react";
import { StyleSheet, View } from "react-native";
import type { Idioma } from "@/i18n";

/**
 * Bandeira desenhada com Views (emoji de bandeira não aparece no Windows/web).
 * pt = Brasil, en = Inglaterra, es = Espanha.
 */
export default function Bandeira({ idioma, largura = 22 }: { idioma: Idioma; largura?: number }) {
  const altura = Math.round(largura * 0.7);
  const base = [styles.base, { width: largura, height: altura }];

  if (idioma === "pt") {
    const losango = altura * 0.72;
    return (
      <View style={[base, { backgroundColor: "#009C3B" }]} accessibilityElementsHidden importantForAccessibility="no">
        <View style={{ width: losango, height: losango, backgroundColor: "#FFDF00", transform: [{ scaleX: 1.35 }, { rotate: "45deg" }] }} />
        <View style={{ position: "absolute", width: altura * 0.46, height: altura * 0.46, borderRadius: altura, backgroundColor: "#002776" }} />
      </View>
    );
  }

  if (idioma === "en") {
    const faixa = Math.max(2, Math.round(altura * 0.2));
    return (
      <View style={[base, { backgroundColor: "#fff" }]} accessibilityElementsHidden importantForAccessibility="no">
        <View style={{ position: "absolute", width: largura, height: faixa, backgroundColor: "#CE1124" }} />
        <View style={{ position: "absolute", width: faixa, height: altura, backgroundColor: "#CE1124" }} />
      </View>
    );
  }

  return (
    <View style={[base, { backgroundColor: "#AA151B" }]} accessibilityElementsHidden importantForAccessibility="no">
      <View style={{ width: largura, height: altura / 2, backgroundColor: "#F1BF00" }} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 3,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.25)",
  },
});
