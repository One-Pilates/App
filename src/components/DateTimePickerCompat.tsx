import { createElement, useEffect, useState } from "react";
import { Modal, Platform, Pressable, Text, TouchableOpacity, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "@/contexts/ThemeContext";

import { tr, useIdioma } from "@/i18n";
/**
 * Troca direta do DateTimePicker (modo data). No celular usa o seletor nativo; no navegador, onde o
 * DateTimePicker não abre, mostra uma janelinha com o calendário do próprio browser (<input type="date">).
 * Mantém o mesmo contrato: onValueChange/onChange recebem a data escolhida; cancelar chama onDismiss.
 */
interface Props {
  value: Date;
  mode?: "date";
  display?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  onChange?: (evento: any, data?: Date) => void;
  onValueChange?: (evento: any, data: Date) => void;
  onDismiss?: () => void;
}

const paraIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const deIso = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, (m || 1) - 1, d || 1, 12);
};

export default function DateTimePickerCompat(props: Props) {
  if (Platform.OS !== "web") {
    return <DateTimePicker {...(props as any)} />;
  }
  return <SeletorDataWeb {...props} />;
}

function SeletorDataWeb({ value, minimumDate, maximumDate, onChange, onValueChange, onDismiss }: Props) {
  const { colors } = useTheme();
  useIdioma();
  const [iso, setIso] = useState(paraIso(value));

  useEffect(() => setIso(paraIso(value)), [value]);

  const min = minimumDate ? paraIso(minimumDate) : undefined;
  const max = maximumDate ? paraIso(maximumDate) : undefined;
  const fora = !iso || (!!min && iso < min) || (!!max && iso > max);

  function cancelar() {
    if (onDismiss) onDismiss();
    else onChange?.({ type: "dismissed" }, undefined);
  }

  function confirmar() {
    if (fora) return;
    const data = deIso(iso);
    const evento = { type: "set", nativeEvent: { timestamp: data.getTime() } };
    if (onValueChange) onValueChange(evento, data);
    else onChange?.(evento, data);
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancelar}>
      <Pressable
        onPress={cancelar}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", padding: 24 }}
      >
        <Pressable
          onPress={() => undefined}
          style={{ width: "100%", maxWidth: 340, borderRadius: 16, padding: 18, backgroundColor: colors.surface }}
        >
          <Text style={{ fontSize: 16, fontWeight: "800", color: colors.text, marginBottom: 12 }}>{tr("x.escolha_a_data")}</Text>
          <View
            style={{
              borderWidth: 1.5,
              borderColor: colors.inputBorder,
              backgroundColor: colors.inputBg,
              borderRadius: 12,
              paddingHorizontal: 12,
              paddingVertical: 10,
            }}
          >
            {createElement("input", {
              type: "date",
              value: iso,
              min,
              max,
              autoFocus: true,
              "aria-label": tr("x.data"),
              onChange: (e: { target: { value: string } }) => setIso(e.target.value),
              style: {
                width: "100%",
                border: "none",
                outline: "none",
                background: "transparent",
                color: colors.inputText,
                fontSize: 15,
                fontFamily: "inherit",
              },
            })}
          </View>
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
            <TouchableOpacity onPress={cancelar} style={{ paddingVertical: 10, paddingHorizontal: 14 }}>
              <Text style={{ color: colors.textSecondary, fontWeight: "700" }}>{tr("x.cancelar")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={confirmar}
              disabled={fora}
              style={{
                paddingVertical: 10,
                paddingHorizontal: 18,
                borderRadius: 10,
                backgroundColor: colors.primary,
                opacity: fora ? 0.5 : 1,
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "800" }}>OK</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
