import { Redirect, Tabs } from "expo-router";
import { ActivityIndicator, Easing, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useTranslation } from "react-i18next";

import { useSafeAreaInsets } from "react-native-safe-area-context";
const hiddenTabOptions = {
  tabBarItemStyle: { display: "none" as const },
  tabBarButton: () => null,
};

export default function StudentLayout() {
  // Barra de navegação do Android: as abas ficam acima dela.
  const insets = useSafeAreaInsets();
  const { signed, user, loading } = useAuth();
  const { colors } = useTheme();
  const { t } = useTranslation();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  if (!signed) return <Redirect href="/(public)/login" />;
  if ((user?.role || "").toUpperCase() !== "ALUNO") {
    return <Redirect href="/(secretary)/dashboard" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: "fade",
        transitionSpec: { animation: "timing", config: { duration: 200, easing: Easing.out(Easing.ease) } },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBg,
          borderTopColor: colors.tabBorder,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: 8 + insets.bottom,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="inicio" options={{ title: t("tabs.inicio"), tabBarIcon: ({ color, size }) => <Feather name="pie-chart" size={size} color={String(color)} /> }} />
      <Tabs.Screen name="agenda" options={{ title: t("tabs.agenda"), tabBarIcon: ({ color, size }) => <Feather name="calendar" size={size} color={String(color)} /> }} />
      <Tabs.Screen name="creditos" options={{ title: t("tabs.creditos"), tabBarIcon: ({ color, size }) => <Feather name="credit-card" size={size} color={String(color)} /> }} />
      <Tabs.Screen name="historico"options={{ title: t("tabs.historico"), tabBarIcon: ({ color, size }) => <Feather name="clock" size={size} color={String(color)} /> }} />
      <Tabs.Screen name="mais" options={{ title: t("tabs.mais"), tabBarIcon: ({ color, size }) => <Feather name="menu" size={size} color={String(color)} /> }} />
      <Tabs.Screen name="perfil" options={hiddenTabOptions} />
      <Tabs.Screen name="notificacoes" options={hiddenTabOptions} />
      <Tabs.Screen name="agenda/detalhes/[id]" options={hiddenTabOptions} />
      <Tabs.Screen name="agenda/solicitar" options={hiddenTabOptions} />
    </Tabs>
  );
}
