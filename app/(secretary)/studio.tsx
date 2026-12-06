import { useEffect, useState, useMemo } from 'react'; 

import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  ActivityIndicator, 
  Alert, 
  Modal, 
  TextInput, 
  KeyboardAvoidingView, 
  Platform, 
} from 'react-native'; 

import { Feather } from '@expo/vector-icons'; 
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router'; 

import api from '@/services/api'; 
import { useTheme, ThemeColors } from '@/contexts/ThemeContext';
import { notify } from '@/utils/notify'; 
import { getColorForEspecialidade } from '@/utils/utils'; 

import { tr, useIdioma } from "@/i18n";
interface Especialidade { 
  id: number; 
  nome: string; 
} 

interface Sala { 
  id: number; 
  nome: string; 
  quantidadeMaximaAlunos: number; 
  quantidadeEquipamentosPCD: number; 
  especialidades?: (string | { nome: string })[]; 
} 

interface SalaForm { 
  nome: string; 
  quantidadeMaximaAlunos: string; 
  quantidadeEquipamentosPCD: string; 
  especialidadesIds: number[]; 
} 

type Tab = 'especialidades' | 'salas'; 

const emptySala: SalaForm = { 
  nome: '', 
  quantidadeMaximaAlunos: '', 
  quantidadeEquipamentosPCD: '', 
  especialidadesIds: [], 
}; 

function nomeEsp(esp: string | { nome: string }): string { 
  return typeof esp === 'string' ? esp : esp.nome; 
} 

export default function StudioScreen() { 
  const router = useRouter(); 
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const [activeTab, setActiveTab] = useState<Tab>('especialidades'); 

  const [especialidades, setEspecialidades] = useState<Especialidade[]>([]); 

  const [salas, setSalas] = useState<Sala[]>([]); 

  const [loading, setLoading] = useState(true); 

 

  // Modal especialidade 

  const [showEspModal, setShowEspModal] = useState(false); 

  const [editingEsp, setEditingEsp] = useState<Especialidade | null>(null); 

  const [formEsp, setFormEsp] = useState(''); 

  const [savingEsp, setSavingEsp] = useState(false); 

 

  // Modal sala 

  const [showSalaModal, setShowSalaModal] = useState(false); 

  const [editingSala, setEditingSala] = useState<Sala | null>(null); 

  const [formSala, setFormSala] = useState<SalaForm>(emptySala); 

  const [savingSala, setSavingSala] = useState(false); 

 

  async function fetchData() { 

    setLoading(true); 

    try { 

      const espResponse = await api.get('api/especialidades'); 

      setEspecialidades(espResponse.data || []); 

      if (activeTab === 'salas') { 

        const salasResponse = await api.get('api/salas'); 

        setSalas(salasResponse.data || []); 

      } 

    } catch (error) { 

      console.warn('Aviso ao buscar dados do studio:', error); 

      notify.error(tr("x.ocorreu_um_erro_ao_carregar_os")); 

    } finally { 

      setLoading(false); 

    } 

  } 

 

  useEffect(() => { 

    void fetchData(); 

    // eslint-disable-next-line react-hooks/exhaustive-deps 

  }, [activeTab]); 

 

  // ----- Especialidades ----- 

  function openAddEsp() { 

    setEditingEsp(null); 

    setFormEsp(''); 

    setShowEspModal(true); 

  } 

 

  function openEditEsp(esp: Especialidade) { 

    setEditingEsp(esp); 

    setFormEsp(esp.nome); 

    setShowEspModal(true); 

  } 

 

  async function saveEsp() { 

    if (!formEsp.trim()) { 

      notify.warning(tr("x.o_nome_da_especialidade_nao_pode")); 

      return; 

    } 

    setSavingEsp(true); 

    try { 

      if (editingEsp) { 

        await api.patch(`api/especialidades/${editingEsp.id}`, { nome: formEsp }); 

        setEspecialidades((prev) => 

          prev.map((e) => (e.id === editingEsp.id ? { ...e, nome: formEsp } : e)), 

        ); 

        notify.success(tr("x.especialidade_atualizada_com_sucesso")); 

      } else { 

        const response = await api.post('api/especialidades', { nome: formEsp }); 

        setEspecialidades((prev) => [...prev, response.data]); 

        notify.success(tr("x.especialidade_criada_com_sucesso")); 

      } 

      setShowEspModal(false); 

    } catch (error) { 

      console.warn('Aviso ao salvar especialidade:', error); 

      notify.error(tr("x.ocorreu_um_erro_ao_salvar_a")); 

    } finally { 

      setSavingEsp(false); 

    } 

  } 

 

  function deleteEsp(esp: Especialidade) { 

    Alert.alert(tr("x.excluir_especialidade"), tr("x.deseja_excluir_essa_acao_nao_pode", { v0: esp.nome }), [ 

      { text: tr("x.cancelar"), style: 'cancel' }, 

      { 

        text: tr("x.excluir"), 

        style: 'destructive', 

        onPress: async () => { 

          try { 

            await api.delete(`api/especialidades/${esp.id}`); 

            setEspecialidades((prev) => prev.filter((e) => e.id !== esp.id)); 

            notify.success(tr("x.especialidade_deletada_com_sucesso")); 

          } catch (error) { 

            console.warn('Aviso ao deletar especialidade:', error); 

            notify.error(tr("x.ocorreu_um_erro_ao_deletar_a")); 

          } 

        }, 

      }, 

    ]); 

  } 

 

  // ----- Salas ----- 

  function openAddSala() { 

    setEditingSala(null); 

    setFormSala(emptySala); 

    setShowSalaModal(true); 

  } 

 

  function openEditSala(sala: Sala) { 

    const ids = (sala.especialidades || []) 

      .map((e) => especialidades.find((esp) => esp.nome === nomeEsp(e))?.id) 

      .filter((id): id is number => id != null); 

    setEditingSala(sala); 

    setFormSala({ 

      nome: sala.nome, 

      quantidadeMaximaAlunos: String(sala.quantidadeMaximaAlunos ?? ''), 

      quantidadeEquipamentosPCD: String(sala.quantidadeEquipamentosPCD ?? ''), 

      especialidadesIds: ids, 

    }); 

    setShowSalaModal(true); 

  } 

 

  function toggleSalaEsp(id: number) { 

    setFormSala((prev) => ({ 

      ...prev, 

      especialidadesIds: prev.especialidadesIds.includes(id) 

        ? prev.especialidadesIds.filter((x) => x !== id) 

        : [...prev.especialidadesIds, id], 

    })); 

  } 

 

  async function saveSala() { 

    if (!formSala.nome.trim()) { 

      notify.warning(tr("x.o_nome_da_sala_nao_pode")); 

      return; 

    } 

    if (!formSala.quantidadeMaximaAlunos || Number.isNaN(Number(formSala.quantidadeMaximaAlunos))) { 

      notify.warning(tr("x.a_quantidade_maxima_de_alunos_deve")); 

      return; 

    } 

    if ( 

      formSala.quantidadeEquipamentosPCD === '' || 

      Number.isNaN(Number(formSala.quantidadeEquipamentosPCD)) 

    ) { 

      notify.warning(tr("x.a_quantidade_de_equipamentos_para_pcd")); 

      return; 

    } 

    if (formSala.especialidadesIds.length === 0) { 

      notify.warning(tr("x.selecione_pelo_menos_uma_especialidade")); 

      return; 

    } 

 

    const salaObj = { 

      nome: formSala.nome, 

      especialidadeIds: formSala.especialidadesIds, 

      quantidadeMaximaAlunos: Number(formSala.quantidadeMaximaAlunos), 

      quantidadeEquipamentosPCD: Number(formSala.quantidadeEquipamentosPCD), 

    }; 

 

    setSavingSala(true); 

    try { 

      if (editingSala) { 

        const response = await api.patch(`api/salas/${editingSala.id}`, salaObj); 

        setSalas((prev) => prev.map((s) => (s.id === editingSala.id ? { ...s, ...response.data } : s))); 

        notify.success(tr("x.sala_atualizada_com_sucesso")); 

      } else { 

        const response = await api.post('api/salas', salaObj); 

        setSalas((prev) => [...prev, response.data]); 

        notify.success(tr("x.sala_criada_com_sucesso")); 

      } 

      setShowSalaModal(false); 

    } catch (error) { 

      console.warn('Aviso ao salvar sala:', error); 

      notify.error(tr("x.ocorreu_um_erro_ao_salvar_a_2")); 

    } finally { 

      setSavingSala(false); 

    } 

  } 

 

  function deleteSala(sala: Sala) { 

    Alert.alert(tr("x.excluir_sala"), tr("x.deseja_excluir_essa_acao_nao_pode", { v0: sala.nome }), [ 

      { text: tr("x.cancelar"), style: 'cancel' }, 

      { 

        text: tr("x.excluir"), 

        style: 'destructive', 

        onPress: async () => { 

          try { 

            await api.delete(`api/salas/${sala.id}`); 

            setSalas((prev) => prev.filter((s) => s.id !== sala.id)); 

            notify.success(tr("x.sala_deletada_com_sucesso")); 

          } catch (error) { 

            console.warn('Aviso ao deletar sala:', error); 

            notify.error(tr("x.ocorreu_um_erro_ao_deletar_a_2")); 

          } 

        }, 

      }, 

    ]); 

  } 

 

  return ( 

    <View style={styles.container}> 

      {/* Header */} 
      <View style={[styles.header, { paddingTop: insets.top > 0 ? insets.top + 6 : 14 }]}> 
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}> 
          <Feather name="arrow-left" size={22} color={colors.text} /> 
        </TouchableOpacity> 
        <Text style={styles.pageTitle}>{tr("x.configuracoes_do_studio")}</Text> 
      </View> 

      {/* Tabs */} 
      <View style={styles.tabsRow}> 
        {(['especialidades', 'salas'] as Tab[]).map((t) => ( 
          <TouchableOpacity 
            key={t} 
            style={[styles.tabBtn, activeTab === t && styles.tabBtnActive]} 
            onPress={() => setActiveTab(t)} 
          > 
            <Text style={[styles.tabText, activeTab === t && styles.tabTextActive]}> 
              {t === 'especialidades' ? tr("x.especialidades_2") : tr("x.salas")} 
            </Text> 
          </TouchableOpacity> 
        ))} 
      </View> 

      {loading ? ( 
        <View style={styles.center}> 
          <ActivityIndicator size="large" color={colors.primary} /> 
        </View> 
      ) : ( 

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}> 

          <View style={styles.sectionHeader}> 

            <Text style={styles.sectionTitle}> 

              {activeTab === 'especialidades' ? tr("x.especialidades_cadastradas") : tr("x.salas_cadastradas")} 

            </Text> 

            <TouchableOpacity 

              style={styles.addButton} 

              onPress={activeTab === 'especialidades' ? openAddEsp : openAddSala} 

            > 

              <Feather name="plus" size={16} color="#fff" /> 

              <Text style={styles.addButtonText}> 

                {activeTab === 'especialidades' ? tr("x.nova") : tr("x.nova_sala")} 

              </Text> 

            </TouchableOpacity> 

          </View> 

 

          {activeTab === 'especialidades' ? ( 

            especialidades.length > 0 ? ( 

              especialidades.map((esp) => { 

                const { backgroundColor } = getColorForEspecialidade(esp.nome); 

                return ( 

                  <View key={esp.id} style={styles.espCard}> 

                    <View style={[styles.colorBar, { backgroundColor }]} /> 

                    <Text style={styles.espName}>{esp.nome}</Text> 

                    <View style={styles.cardActions}> 

                      <TouchableOpacity style={styles.actionBtn} onPress={() => openEditEsp(esp)}> 

                        <Feather name="edit-2" size={17} color={colors.textSecondary} /> 

                      </TouchableOpacity> 

                      <TouchableOpacity style={styles.actionBtn} onPress={() => deleteEsp(esp)}> 

                        <Feather name="trash-2" size={17} color={colors.danger} /> 

                      </TouchableOpacity> 

                    </View> 

                  </View> 

                ); 

              }) 

            ) : ( 

              <Text style={styles.empty}>{tr("x.nenhuma_especialidade_cadastrada_ainda")}</Text> 

            ) 

          ) : salas.length > 0 ? ( 

            salas.map((sala) => ( 

              <View key={sala.id} style={styles.salaCard}> 

                <View style={styles.salaHeader}> 

                  <Text style={styles.salaName}>{sala.nome}</Text> 

                  <View style={styles.cardActions}> 

                    <TouchableOpacity style={styles.actionBtn} onPress={() => openEditSala(sala)}> 

                      <Feather name="edit-2" size={17} color={colors.textSecondary} /> 

                    </TouchableOpacity> 

                    <TouchableOpacity style={styles.actionBtn} onPress={() => deleteSala(sala)}> 

                      <Feather name="trash-2" size={17} color={colors.danger} /> 

                    </TouchableOpacity> 

                  </View> 

                </View> 

 

                <View style={styles.salaMeta}> 

                  <View style={styles.metaBadge}> 
                    <Feather name="users" size={13} color={colors.primary} />
                    <Text style={styles.metaBadgeText}>{sala.quantidadeMaximaAlunos} alunos</Text> 

                  </View> 

                  <View style={styles.metaBadge}> 
                    <Feather name="heart" size={13} color={colors.textSecondary} />
                    <Text style={styles.metaBadgeText}> 

                      {sala.quantidadeEquipamentosPCD} equip. PCD 

                    </Text> 

                  </View> 

                </View> 

 

                <Text style={styles.salaEspLabel}>{tr("x.especialidades_2")}</Text> 

                <View style={styles.chipsWrap}> 

                  {sala.especialidades && sala.especialidades.length > 0 ? ( 

                    sala.especialidades.map((e, i) => { 

                      const nome = nomeEsp(e); 

                      const { backgroundColor } = getColorForEspecialidade(nome); 

                      return ( 

                        <View key={`${nome}-${i}`} style={[styles.espChip, { backgroundColor }]}> 

                          <Text style={styles.espChipText}>{nome}</Text> 

                        </View> 

                      ); 

                    }) 

                  ) : ( 

                    <Text style={styles.noEsp}>{tr("x.nenhuma_especialidade_vinculada")}</Text> 

                  )} 

                </View> 

              </View> 

            )) 

          ) : ( 

            <Text style={styles.empty}>{tr("x.nenhuma_sala_cadastrada_ainda")}</Text> 

          )} 

        </ScrollView> 

      )} 

 

      {/* Modal Especialidade */} 

      <Modal visible={showEspModal} transparent animationType="fade" onRequestClose={() => setShowEspModal(false)}> 

        <KeyboardAvoidingView 

          style={styles.modalOverlay} 

          behavior={Platform.OS === 'ios' ? 'padding' : undefined} 

        > 

          <View style={styles.modalCard}> 

            <View style={styles.modalHeader}> 

              <Text style={styles.modalTitle}> 

                {editingEsp ? tr("x.editar_especialidade") : tr("x.nova_especialidade")} 

              </Text> 

              <TouchableOpacity onPress={() => setShowEspModal(false)}> 

                <Feather name="x" size={24} color="#94a3b8" /> 

              </TouchableOpacity> 

            </View> 

 

            <Text style={styles.label}>{tr("x.nome_da_especialidade")}</Text> 

            <TextInput 

              style={styles.input} 

              value={formEsp} 

              onChangeText={setFormEsp} 

              placeholder={tr("x.ex_fisioterapia")} 

              placeholderTextColor="#94a3b8" 

            /> 

 

            <View style={styles.modalActions}> 

              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowEspModal(false)}> 

                <Text style={styles.cancelBtnText}>{tr("x.cancelar")}</Text> 

              </TouchableOpacity> 

              <TouchableOpacity style={styles.saveBtn} onPress={saveEsp} disabled={savingEsp}> 

                {savingEsp ? ( 

                  <ActivityIndicator color="#fff" /> 

                ) : ( 

                  <Text style={styles.saveBtnText}>{tr("x.salvar")}</Text> 

                )} 

              </TouchableOpacity> 

            </View> 

          </View> 

        </KeyboardAvoidingView> 

      </Modal> 

 

      {/* Modal Sala */} 

      <Modal visible={showSalaModal} transparent animationType="fade" onRequestClose={() => setShowSalaModal(false)}> 

        <KeyboardAvoidingView 

          style={styles.modalOverlay} 

          behavior={Platform.OS === 'ios' ? 'padding' : undefined} 

        > 

          <View style={[styles.modalCard, styles.modalCardLarge]}> 

            <View style={styles.modalHeader}> 

              <Text style={styles.modalTitle}>{editingSala ? tr("x.editar_sala") : tr("x.nova_sala")}</Text> 

              <TouchableOpacity onPress={() => setShowSalaModal(false)}> 

                <Feather name="x" size={24} color="#94a3b8" /> 

              </TouchableOpacity> 

            </View> 

 

            <ScrollView showsVerticalScrollIndicator={false}> 

              <Text style={styles.label}>{tr("x.nome_da_sala")}</Text> 

              <TextInput 

                style={styles.input} 

                value={formSala.nome} 

                onChangeText={(v) => setFormSala((p) => ({ ...p, nome: v }))} 

                placeholder={tr("x.ex_sala_reformer")} 

                placeholderTextColor="#94a3b8" 

              /> 

 

              <View style={styles.rowGroup}> 

                <View style={styles.flex1}> 

                  <Text style={styles.label}>{tr("x.capacidade")}</Text> 

                  <TextInput 

                    style={styles.input} 

                    value={formSala.quantidadeMaximaAlunos} 

                    onChangeText={(v) => 

                      setFormSala((p) => ({ ...p, quantidadeMaximaAlunos: v.replace(/\D/g, '') })) 

                    } 

                    placeholder="0" 

                    placeholderTextColor="#94a3b8" 

                    keyboardType="number-pad" 

                  /> 

                </View> 

                <View style={styles.flex1}> 

                  <Text style={styles.label}>{tr("x.equip_pcd")}</Text> 

                  <TextInput 

                    style={styles.input} 

                    value={formSala.quantidadeEquipamentosPCD} 

                    onChangeText={(v) => 

                      setFormSala((p) => ({ ...p, quantidadeEquipamentosPCD: v.replace(/\D/g, '') })) 

                    } 

                    placeholder="0" 

                    placeholderTextColor="#94a3b8" 

                    keyboardType="number-pad" 

                  /> 

                </View> 

              </View> 

 

              <Text style={styles.label}>{tr("x.especialidades_permitidas")}</Text> 

              <View style={styles.chipsWrap}> 

                {especialidades.map((esp) => { 

                  const selected = formSala.especialidadesIds.includes(esp.id); 

                  return ( 

                    <TouchableOpacity 

                      key={esp.id} 

                      style={[styles.selectChip, selected && styles.selectChipActive]} 

                      onPress={() => toggleSalaEsp(esp.id)} 

                    > 

                      <Text style={[styles.selectChipText, selected && styles.selectChipTextActive]}> 

                        {esp.nome} 

                      </Text> 

                      {selected && <Feather name="check" size={14} color="#fff" />} 

                    </TouchableOpacity> 

                  ); 

                })} 

              </View> 

            </ScrollView> 

 

            <View style={styles.modalActions}> 

              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowSalaModal(false)}> 

                <Text style={styles.cancelBtnText}>{tr("x.cancelar")}</Text> 

              </TouchableOpacity> 

              <TouchableOpacity style={styles.saveBtn} onPress={saveSala} disabled={savingSala}> 

                {savingSala ? ( 

                  <ActivityIndicator color="#fff" /> 

                ) : ( 

                  <Text style={styles.saveBtnText}>{tr("x.salvar")}</Text> 

                )} 

              </TouchableOpacity> 

            </View> 

          </View> 

        </KeyboardAvoidingView> 

      </Modal> 

    </View> 

  ); 

} 

 

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingBottom: 8,
    },

    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceCard,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },

    pageTitle: { fontSize: 20, fontWeight: 'bold', color: colors.text, flex: 1 },

    tabsRow: {
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: 16,
      marginBottom: 8,
    },

    tabBtn: {
      paddingVertical: 10,
      paddingHorizontal: 18,
      borderRadius: 999,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },

    tabBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },

    tabText: { fontSize: 14, fontWeight: '700', color: colors.textSecondary },

    tabTextActive: { color: '#fff' },

    content: { padding: 16, paddingBottom: 60 },

    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },

    sectionTitle: { fontSize: 18, fontWeight: 'bold', color: colors.text, flex: 1 },

    addButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 10,
    },

    addButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },

    empty: { textAlign: 'center', color: colors.textMuted, fontWeight: '500', marginTop: 40 },

    espCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceCard,
      borderRadius: 14,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 6,
      elevation: 1,
    },

    colorBar: { width: 6, height: 36, borderRadius: 3, marginRight: 14 },

    espName: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },

    cardActions: { flexDirection: 'row', gap: 6 },

    actionBtn: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },

    salaCard: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 18,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 8,
      elevation: 2,
    },

    salaHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },

    salaName: { fontSize: 18, fontWeight: '800', color: colors.text, flex: 1 },

    salaMeta: { flexDirection: 'row', gap: 10, marginBottom: 14 },

    metaBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 10,
      borderWidth: 1,
      backgroundColor: colors.surfaceSubtle,
      borderColor: colors.borderSubtle,
    },

    metaBadgeText: { color: colors.text, fontWeight: '600', fontSize: 12.5 },

    salaEspLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 8,
    },

    chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

    espChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },

    espChipText: { color: '#fff', fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase' },

    noEsp: { color: colors.textMuted, fontStyle: 'italic', fontSize: 13 },

    modalOverlay: {
      flex: 1,
      backgroundColor: isDark ? 'rgba(0,0,0,0.68)' : 'rgba(15,23,42,0.4)',
      justifyContent: 'center',
      padding: 20,
    },

    modalCard: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 20,
      padding: 24,
      borderWidth: isDark ? 1 : 0,
      borderColor: colors.border,
    },

    modalCardLarge: { maxHeight: '85%' },

    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 20,
    },

    modalTitle: { fontSize: 20, fontWeight: 'bold', color: colors.text },

    label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 8, marginTop: 8 },

    input: {
      backgroundColor: colors.inputBg,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: colors.inputBorder,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.inputText,
    },

    rowGroup: { flexDirection: 'row', gap: 12 },

    flex1: { flex: 1 },

    selectChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },

    selectChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },

    selectChipText: { fontSize: 14, color: colors.textSecondary, fontWeight: '500' },

    selectChipTextActive: { color: '#fff' },

    modalActions: { flexDirection: 'row', gap: 12, marginTop: 20 },

    cancelBtn: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 12,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
    },

    cancelBtnText: { color: colors.textSecondary, fontWeight: 'bold', fontSize: 15 },

    saveBtn: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 12,
      backgroundColor: colors.primary,
      alignItems: 'center',
    },

    saveBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  }); 