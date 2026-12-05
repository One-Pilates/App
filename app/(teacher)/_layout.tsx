import { Redirect, Tabs } from 'expo-router';
import { View, ActivityIndicator, Image, Easing } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';

import { useSafeAreaInsets } from "react-native-safe-area-context";
// Fluxo de Professor.
export default function TeacherLayout() {
  // Barra de navegação do Android: as abas ficam acima dela.
  const insets = useSafeAreaInsets();
  const { signed, user, loading } = useAuth();
  const { colors } = useTheme();
  const { t } = useTranslation();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const role = (user?.role || '').toUpperCase();
  if (!signed) return <Redirect href="/(public)/login" />;
  if (role !== 'PROFESSOR') return <Redirect href="/(secretary)/dashboard" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        transitionSpec: {
          animation: 'timing',
          config: {
            duration: 200,
            easing: Easing.out(Easing.ease),
          },
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBg,
          borderTopWidth: 1,
          borderTopColor: colors.tabBorder,
          height: 60 + insets.bottom,
          paddingBottom: 8 + insets.bottom,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{ title: t('tabs.inicio'), tabBarIcon: ({ color, size }) => <Feather name="pie-chart" size={size} color={String(color)} /> }}
      />
      <Tabs.Screen
        name="agenda"
        options={{ title: t('tabs.agenda'), tabBarIcon: ({ color, size }) => <Feather name="calendar" size={size} color={String(color)} /> }}
      />
      <Tabs.Screen
        name="perfil"
        options={{ title: t('tabs.perfil'), tabBarIcon: ({ color, size }) => <Feather name="user" size={size} color={String(color)} /> }}
      />
      <Tabs.Screen name="notificacoes" options={{ tabBarItemStyle: { display: 'none' }, tabBarButton: () => null }} />
    </Tabs>
  );
}
