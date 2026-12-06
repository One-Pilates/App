import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "@/contexts/AuthContext";
import { NotificacoesProvider } from "@/contexts/NotificacoesContext";
import { ThemeProvider, useTheme } from "@/contexts/ThemeContext";
import GlobalAlertModal from "@/components/GlobalAlertModal";
import { setupGlobalAlertInterceptor } from "@/utils/alertManager";
import { carregarIdioma } from "@/i18n";

// Ativa a interceptação de alertas nativos globalmente para o padrão OnePilates (branco e laranja)
setupGlobalAlertInterceptor();

function ThemedRootApp() {
  const { isDark } = useTheme();

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade",
          animationDuration: 240,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(public)" />
        <Stack.Screen name="(secretary)" />
        <Stack.Screen name="(teacher)" />
        <Stack.Screen name="(aluno)" />
      </Stack>
      <GlobalAlertModal />
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    setupGlobalAlertInterceptor();
    void carregarIdioma();
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificacoesProvider>
          <ThemedRootApp />
        </NotificacoesProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
