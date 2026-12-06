import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { urlApi } from "@/services/api";
import { formatarTelefone } from '@/utils/utils';
import { useTheme, ThemeColors } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import SaudeAlunoSecao from '@/components/saude/SaudeAlunoSecao';
import CreditosAlunoSecao from '@/components/creditos/CreditosAlunoSecao';
import AvatarFoto from '@/components/AvatarFoto';
import { fotoAlunoApi } from '@/services/aluno';

import { tr, useIdioma } from "@/i18n";
type Tipo = 'aluno' | 'professor' | 'secretaria';

interface DadosUser {
  id: number;
  foto?: string | null;
  nome?: string;
  email?: string;
  cargo?: string;
  telefone?: string;
  tipoContato?: string;
  dataNascimento?: string;
  idade?: string;
  notificacaoAtiva?: boolean;
  alunoComLimitacoesFisicas?: boolean;
  observacao?: string;
  endereco?: {
    rua?: string;
    numero?: string;
    bairro?: string;
    cidade?: string;
    estado?: string;
    uf?: string;
    cep?: string;
  };
  especialidades?: { id: number; nome: string }[];
}

function formatarDataBr(iso?: string): string {
  if (!iso) return '';
  const [ano, mes, dia] = iso.split('-');
  if (!ano || !mes || !dia) return iso;
  return `${dia}/${mes}/${ano}`;
}

function Campo({
  icon,
  label,
  value,
  last = false,
  styles,
  colors,
}: {
  icon?: keyof typeof Feather.glyphMap;
  label: string;
  value?: string;
  last?: boolean;
  styles: any;
  colors: ThemeColors;
}) {
  return (
    <View style={[styles.infoRow, last && styles.infoRowLast]}>
      <View style={styles.infoLabelRow}>
        {icon ? (
          <Feather name={icon} size={14} color={colors.textMuted} style={styles.fieldIcon} />
        ) : null}
        <Text style={styles.label}>{label}</Text>
      </View>
      <Text style={styles.readonlyText}>{value || '—'}</Text>
    </View>
  );
}

export default function PerfilView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const { tipo: tipoParam, id } = useLocalSearchParams<{ tipo: string; id: string }>();
  const tipo = (tipoParam as Tipo) || 'aluno';
  const { user } = useAuth();
  const ehAdmin = (user?.role || '').toUpperCase() === 'ADMINISTRADOR';
  const podeEditarCreditos = ehAdmin || (user?.role || '').toUpperCase() === 'SECRETARIA';

  const [dados, setDados] = useState<DadosUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const mountTs = useRef(Date.now()).current;

  useEffect(() => {
    void AsyncStorage.getItem('token').then((t) => setToken(t ? t.replace(/^"|"$/g, '') : null));
  }, []);

  useEffect(() => {
    async function fetchUser() {
      if (!id) return;
      setLoading(true);
      try {
        const endpoint =
          tipo === 'professor'
            ? `api/professores/${id}`
            : tipo === 'secretaria'
            ? `api/secretarias/${id}`
            : `api/alunos/${id}`;
        const response = await api.get(endpoint);
        setDados(response.data);
      } catch (error) {
        console.warn(`Aviso ao buscar ${tipo}:`, error);
        setDados(null);
      } finally {
        setLoading(false);
      }
    }
    void fetchUser();
  }, [id, tipo]);

  const titulo =
    tipo === 'professor'
      ? tr("x.perfil_do_professor")
      : tipo === 'secretaria'
      ? tr("x.perfil_da_secretaria")
      : tr("x.perfil_do_aluno");

  const cargoLabel =
    tipo === 'professor'
      ? dados?.cargo || tr("x.professor")
      : tipo === 'secretaria'
      ? dados?.cargo || tr("x.secretaria")
      : tr("x.aluno");

  const fotoUri =
    tipo !== 'aluno' && dados?.id
      ? urlApi(`api/imagens/funcionarios/${dados.id}?t=${mountTs}`)
      : null;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#f77433" />
      </View>
    );
  }

  if (!dados) {
    return (
      <View style={styles.center}>
        <Text style={styles.notFound}>{tr("x.perfil_nao_encontrado")}</Text>
        <TouchableOpacity style={styles.backLink} onPress={() => router.back()}>
          <Feather name="arrow-left" size={18} color="#f77433" />
          <Text style={styles.backLinkText}>{tr("x.voltar")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const endereco = dados.endereco || {};
  const numeroVisivel = endereco.numero && endereco.numero !== '0' ? endereco.numero : '';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: insets.top > 0 ? insets.top + 10 : 20 }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerTexts}>
          <Text style={styles.pageTitle}>{titulo}</Text>
          <Text style={styles.pageSubtitle}>{tr("x.visualizacao_dos_dados_cadastrados")}</Text>
        </View>
      </View>

      {/* Header card */}
      <View style={styles.card}>
        <View style={styles.profileHeader}>
          {tipo === 'aluno' ? (
            <View style={{ marginRight: 16 }}>
              <AvatarFoto
                nome={dados.nome || tr("x.aluno")}
                foto={dados.foto}
                tamanho={68}
                enviar={podeEditarCreditos ? (fd) => fotoAlunoApi.enviar(dados.id, fd) : undefined}
                remover={podeEditarCreditos ? () => fotoAlunoApi.remover(dados.id) : undefined}
                onAlterada={(f) => setDados((d) => (d ? { ...d, foto: f } : d))}
              />
            </View>
          ) : fotoUri ? (
            <Image
              source={{
                uri: fotoUri,
                headers: token ? { Authorization: `Bearer ${token}` } : undefined,
              }}
              style={styles.avatarImage}
            />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(dados.nome || 'U').charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{dados.nome}</Text>
            <Text style={styles.profileRole}>{cargoLabel}</Text>
          </View>
        </View>
      </View>

      {/* Informações pessoais */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Feather name="user" size={18} color={colors.primary} />
          <Text style={styles.cardTitle}>{tr("x.informacoes_pessoais")}</Text>
        </View>
        <Campo icon="user" label={tr("x.nome_completo_2")} value={dados.nome} styles={styles} colors={colors} />
        <Campo icon="mail" label="E-mail" value={dados.email} styles={styles} colors={colors} />
        <Campo
          icon="calendar"
          label={tr("x.data_de_nascimento")}
          value={formatarDataBr(dados.dataNascimento || dados.idade)}
          styles={styles}
          colors={colors}
        />
        <Campo
          icon="phone"
          label={tr("x.telefone")}
          value={formatarTelefone(dados.tipoContato || dados.telefone)}
          last
          styles={styles}
          colors={colors}
        />
      </View>

      {/* Endereço */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Feather name="map-pin" size={18} color={colors.primary} />
          <Text style={styles.cardTitle}>{tr("x.endereco")}</Text>
        </View>
        <Campo
          label={tr("x.logradouro")}
          value={
            endereco.rua
              ? `${endereco.rua}${numeroVisivel ? `, ${numeroVisivel}` : ''}`
              : undefined
          }
          styles={styles}
          colors={colors}
        />
        <Campo label={tr("x.bairro")} value={endereco.bairro} styles={styles} colors={colors} />
        <Campo
          label={tr("x.cidade_uf")}
          value={
            endereco.cidade
              ? `${endereco.cidade}${endereco.uf ? ` - ${endereco.uf}` : ''}`
              : endereco.uf
          }
          styles={styles}
          colors={colors}
        />
        <Campo label={tr("x.estado")} value={endereco.estado} styles={styles} colors={colors} />
        <Campo label="CEP" value={endereco.cep} last styles={styles} colors={colors} />
      </View>

      {/* Notificações / Saúde */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Feather name={tipo !== 'aluno' ? 'bell' : 'activity'} size={18} color={colors.primary} />
          <Text style={styles.cardTitle}>
            {tipo !== 'aluno' ? tr("x.preferencias_de_notificacao") : tr("x.informacoes_de_saude")}
          </Text>
        </View>
        <View style={styles.statusRow}>
          <View style={styles.statusTextWrap}>
            <Text style={styles.statusTitle}>
              {tipo !== 'aluno' ? tr("x.recebe_notificacoes") : tr("x.problema_de_mobilidade")}
            </Text>
            <Text style={styles.statusSubtitle}>
              {tipo !== 'aluno'
                ? tr("x.recebe_atualizacoes_sobre_suas_aulas_e")
                : tr("x.aluno_possui_limitacoes_fisicas_ou_de")}
            </Text>
          </View>
          <View
            style={[
              styles.boolBadge,
              (tipo !== 'aluno' ? dados.notificacaoAtiva : dados.alunoComLimitacoesFisicas)
                ? styles.boolBadgeYes
                : styles.boolBadgeNo,
            ]}
          >
            <Text
              style={[
                styles.boolBadgeText,
                (tipo !== 'aluno' ? dados.notificacaoAtiva : dados.alunoComLimitacoesFisicas)
                  ? styles.boolBadgeTextYes
                  : styles.boolBadgeTextNo,
              ]}
            >
              {(tipo !== 'aluno' ? dados.notificacaoAtiva : dados.alunoComLimitacoesFisicas)
                ? tr("x.sim")
                : tr("x.nao")}
            </Text>
          </View>
        </View>
      </View>

      {/* Observações */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Feather name="file-text" size={18} color={colors.primary} />
          <Text style={styles.cardTitle}>{tr("x.observacoes")}</Text>
        </View>

        <Text style={styles.observacaoText}>
          {dados.observacao || tr("x.nenhuma_observacao_registrada_2")}
        </Text>
      </View>

      {/* Créditos de aula por modalidade (admin e secretária) */}
      {tipo === 'aluno' && dados.id && podeEditarCreditos ? (
        <CreditosAlunoSecao alunoId={Number(dados.id)} />
      ) : null}

      {/* Diagnósticos e evidências salvas (aluno) */}
      {tipo === 'aluno' && dados.id ? (
        <SaudeAlunoSecao alunoId={Number(dados.id)} podeVerEvidencias={ehAdmin} />
      ) : null}

      {/* Especialidades (professor) */}
      {tipo === 'professor' && (dados.especialidades?.length ?? 0) > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Feather name="award" size={18} color={colors.primary} />
            <Text style={styles.cardTitle}>{tr("x.especialidades_2")}</Text>
          </View>
          <View style={styles.chipsWrap}>
            {dados.especialidades?.map((esp) => (
              <View key={esp.id} style={styles.chip}>
                <Feather name="check" size={13} color={colors.primary} />
                <Text style={styles.chipText}>{esp.nome}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 16, paddingBottom: 40 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
    notFound: { fontSize: 16, fontWeight: '600', color: '#e11d48', marginBottom: 12 },
    backLink: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    backLinkText: { color: '#f77433', fontWeight: '600' },
    headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    headerTexts: { flex: 1 },
    pageTitle: { fontSize: 20, fontWeight: 'bold', color: colors.text },
    pageSubtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
    card: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 20,
      marginBottom: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 8,
      elevation: 2,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    profileHeader: { flexDirection: 'row', alignItems: 'center' },
    avatar: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1.5,
      borderColor: colors.primary,
      marginRight: 16,
    },
    avatarImage: {
      width: 68,
      height: 68,
      borderRadius: 34,
      borderWidth: 1.5,
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
      marginRight: 16,
    },
    avatarText: { fontSize: 26, fontWeight: 'bold', color: colors.primary },
    profileInfo: { flex: 1 },
    profileName: { fontSize: 19, fontWeight: 'bold', color: colors.text },
    profileRole: { fontSize: 13.5, color: colors.textSecondary, marginTop: 2 },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginLeft: 8 },
    infoRow: {
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    infoRowLast: {
      borderBottomWidth: 0,
      paddingBottom: 2,
    },
    infoLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 3,
    },
    label: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
    fieldIcon: { marginRight: 6 },
    readonlyText: { fontSize: 14.5, color: colors.text, fontWeight: '500' },
    observacaoText: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 2,
    },
    statusTextWrap: { flex: 1, paddingRight: 12 },
    statusTitle: { fontSize: 14.5, fontWeight: '600', color: colors.text, marginBottom: 2 },
    statusSubtitle: { fontSize: 12.5, color: colors.textMuted },
    boolBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, borderWidth: 1 },
    boolBadgeYes: {
      backgroundColor: isDark ? 'rgba(4, 120, 87, 0.2)' : '#ecfdf5',
      borderColor: isDark ? 'rgba(4, 120, 87, 0.4)' : '#d1fae5',
    },
    boolBadgeNo: {
      backgroundColor: colors.surfaceSubtle,
      borderColor: colors.borderSubtle,
    },
    boolBadgeText: { fontSize: 12.5, fontWeight: '700' },
    boolBadgeTextYes: { color: isDark ? '#34d399' : '#047857' },
    boolBadgeTextNo: { color: colors.textMuted },
    chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: colors.primaryLight,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(234, 96, 30, 0.35)' : '#ffd9c2',
    },
    chipText: { fontSize: 13, color: colors.primary, fontWeight: '700' },
  });