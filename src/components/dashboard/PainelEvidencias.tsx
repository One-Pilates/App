import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme, ThemeColors } from '@/contexts/ThemeContext';

/**
 * Aba "Base de evidências". Os KPIs e gráficos do ETL chegam numa fase futura, guiados pelo
 * Prompt CLEAR (NF-02). Por enquanto a aba explica o que virá e como pesquisar estudos hoje.
 */
export default function PainelEvidencias() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  return (
    <View style={styles.card}>
      <View style={styles.icone}>
        <Feather name="book-open" size={26} color={colors.primary} />
      </View>
      <Text style={styles.titulo}>Base de evidências</Text>
      <Text style={styles.texto}>
        Os indicadores e gráficos da base de estudos clínicos chegam numa próxima fase. Enquanto
        isso, pesquise estudos pelo botão ✨ Pesquisar evidências, ao abrir um aluno na aula, na
        agenda.
      </Text>
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 24,
      alignItems: 'center',
      marginBottom: 20,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    icone: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    titulo: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 8 },
    texto: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 20, textAlign: 'center' },
  });
