import React, { useState } from "react";
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, TouchableOpacity } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme } from "@/contexts/ThemeContext";
import { adicionarAoCalendario, LEMBRETE_MINUTOS, type EventoAula } from "@/utils/calendario";
import { notify } from "@/utils/notify";

/** "Adicionar ao calendário": salva a aula na agenda do celular com lembrete (no navegador, baixa um .ics). */
export default function BotaoCalendario({ evento }: { evento: EventoAula }) {
  const { colors } = useTheme();
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);

  async function salvar() {
    setSalvando(true);
    try {
      const r = await adicionarAoCalendario(evento);
      if (r === "sem-permissao") {
        notify.warning("Libere o acesso ao calendário nas configurações do celular para salvar a aula.");
        if (Platform.OS !== "web") Linking.openSettings().catch(() => undefined);
        return;
      }
      setSalvo(true);
      notify.success(
        r === "baixado"
          ? "Arquivo da aula baixado. Abra-o para colocar na sua agenda."
          : `Aula salva no calendário, com lembrete ${LEMBRETE_MINUTOS} minutos antes.`,
      );
    } catch (e) {
      console.warn("Falha ao salvar no calendário", e);
      notify.error("Não foi possível salvar no calendário.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <TouchableOpacity
      style={[styles.botao, { borderColor: colors.primary }]}
      onPress={salvar}
      disabled={salvando}
      accessibilityLabel="Adicionar ao calendário"
    >
      {salvando ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <>
          <Feather name={salvo ? "check" : "calendar"} size={18} color={colors.primary} />
          <Text style={[styles.texto, { color: colors.primary }]}>
            {salvo ? "Salva no calendário" : "Adicionar ao calendário"}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  botao: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  texto: { fontSize: 15, fontWeight: "800" },
});
