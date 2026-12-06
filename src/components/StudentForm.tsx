import { useEffect, useState, useMemo } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  Modal,
  FlatList,
  Platform,
  ActivityIndicator,
  KeyboardAvoidingView,
  Alert,
} from "react-native";

import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTheme, ThemeColors } from "@/contexts/ThemeContext";
import StepIndicator from "@/components/form/StepIndicator";

import DateTimePicker from "@/components/DateTimePickerCompat";

import api from "@/services/api";

import { notify } from "@/utils/notify";

import {
  formatarTelefone,
  formatarCep,
  formatarCpf,
  somenteDigitos,
  validarEmail,
  validarCpf,
  getEstadoNome,
  dataParaIso,
  isoParaData,
} from "@/utils/utils";

import { tr, useIdioma } from "@/i18n";
interface DadosPessoais {
  nomeCompleto: string;

  email: string;

  cpf: string;

  dataNascimento: string;

  telefone: string;
}

interface EnderecoForm {
  cep: string;

  logradouro: string;

  numero: string;

  bairro: string;

  cidade: string;

  estado: string;

  uf: string;
}

interface InformacoesAluno {
  problemasMobilidade: boolean;

  notificacaoAtiva: boolean;

  observacao: string;
}

interface PacoteForm {
  especialidadeId: number;
  especialidade: string;
  saldo: number;
}

type Erros = Record<string, string>;

const UFS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",

  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
];

const ETAPAS = () => [
  { label: tr("x.dados_pessoais") },

  { label: tr("x.endereco") },

  { label: tr("x.informacoes") },

  { label: tr("x.confirmacao") },
];

function formatarDataBr(iso?: string): string {
  if (!iso) return "";

  const [ano, mes, dia] = iso.split("-");

  if (!ano || !mes || !dia) return iso;

  return `${dia}/${mes}/${ano}`;
}

export default function StudentForm({ alunoId }: { alunoId?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);
  const isEditMode = !!alunoId;

  const [etapaAtual, setEtapaAtual] = useState(1);

  const [carregando, setCarregando] = useState(false);

  const [carregandoDados, setCarregandoDados] = useState(isEditMode);

  const [erros, setErros] = useState<Erros>({});

  const [dadosPessoais, setDadosPessoais] = useState<DadosPessoais>({
    nomeCompleto: "",

    email: "",

    cpf: "",

    dataNascimento: "",

    telefone: "",
  });

  const [endereco, setEndereco] = useState<EnderecoForm>({
    cep: "",

    logradouro: "",

    numero: "",

    bairro: "",

    cidade: "",

    estado: "",

    uf: "",
  });

  const [informacoesAluno, setInformacoesAluno] = useState<InformacoesAluno>({
    problemasMobilidade: false,

    notificacaoAtiva: true,

    observacao: "",
  });

  const [semNumero, setSemNumero] = useState(false);

  const [showDatePicker, setShowDatePicker] = useState(false);

  const [showUfModal, setShowUfModal] = useState(false);

  // Pacote de aulas por especialidade. Cadastro: todas começam com 0 aula.
  const [pacotes, setPacotes] = useState<PacoteForm[]>([]);
  const [pacotesOriginais, setPacotesOriginais] = useState<PacoteForm[]>([]);

  useEffect(() => {
    const carregar: Promise<PacoteForm[]> = isEditMode
      ? api.get(`api/alunos/${alunoId}/pacotes`).then((res) => res.data || [])
      : api.get("api/especialidades").then((res) =>
          (res.data || []).map((e: { id: number; nome: string }) => ({
            especialidadeId: e.id,
            especialidade: e.nome,
            saldo: 0,
          })),
        );

    carregar
      .then((lista) => {
        setPacotes(lista);
        setPacotesOriginais(lista);
      })
      .catch((err) => {
        console.warn("Aviso ao carregar o pacote de aulas:", err);
        notify.warning(tr("x.nao_foi_possivel_carregar_o_pacote"));
      });
  }, [alunoId]);

  function atualizarPacote(especialidadeId: number, valor: string) {
    const aulas = Math.max(0, Number.parseInt(valor.replace(/\D/g, ""), 10) || 0);
    setPacotes((prev) =>
      prev.map((p) => (p.especialidadeId === especialidadeId ? { ...p, saldo: aulas } : p)),
    );
  }

  // Grava só os saldos que mudaram. Devolve false se algum falhar, sem perder o cadastro já feito.
  async function salvarPacotes(id?: number | string): Promise<boolean> {
    if (!id) return false;
    const alterados = pacotes.filter((p) => {
      const original = pacotesOriginais.find((o) => o.especialidadeId === p.especialidadeId);
      return p.saldo !== (original?.saldo ?? 0);
    });
    try {
      await Promise.all(
        alterados.map((p) =>
          api.put(`api/alunos/${id}/pacotes/${p.especialidadeId}`, { aulas: p.saldo }),
        ),
      );
      return true;
    } catch (err) {
      console.warn("Aviso ao salvar o pacote de aulas:", err);
      return false;
    }
  }

  // Carrega o aluno no modo edição.

  useEffect(() => {
    if (!isEditMode) return;

    api

      .get(`api/alunos/${alunoId}`)

      .then((res) => {
        const a = res.data;

        setDadosPessoais({
          nomeCompleto: a.nome || "",

          email: a.email || "",

          cpf: formatarCpf(a.cpf) || "",

          dataNascimento: a.dataNascimento
            ? a.dataNascimento.substring(0, 10)
            : "",

          telefone: formatarTelefone(a.telefone) || "",
        });

        setEndereco({
          cep: formatarCep(a.endereco?.cep) || "",

          logradouro: a.endereco?.rua || "",

          numero: a.endereco?.numero || "",

          bairro: a.endereco?.bairro || "",

          cidade: a.endereco?.cidade || "",

          estado: a.endereco?.estado || "",

          uf: a.endereco?.uf || "",
        });

        setInformacoesAluno({
          problemasMobilidade: a.alunoComLimitacoesFisicas ?? false,

          notificacaoAtiva: a.notificacaoAtiva ?? true,

          observacao: a.observacao || "",
        });
      })

      .catch((err) => {
        console.warn("Aviso ao carregar aluno para edição:", err);

        notify.error(tr("x.nao_foi_possivel_carregar_os_dados_2"));

        router.back();
      })

      .finally(() => setCarregandoDados(false));
  }, [alunoId]);

  useEffect(() => {
    if (endereco.numero === "0" || endereco.numero.toUpperCase() === "S/N") {
      setSemNumero(true);
    }
  }, [endereco.numero]);

  function limparErros(campos: string[]) {
    setErros((prev) => {
      if (!campos.some((c) => prev[c])) return prev;

      const novos = { ...prev };

      campos.forEach((c) => delete novos[c]);

      return novos;
    });
  }

  // A tela segue montada no navegador de tabs; limpamos ao sair para não reabrir preenchida.

  function sair() {
    if (!isEditMode) {
      setEtapaAtual(1);

      setErros({});

      setSemNumero(false);

      setDadosPessoais({
        nomeCompleto: "",
        email: "",
        cpf: "",
        dataNascimento: "",
        telefone: "",
      });

      setEndereco({
        cep: "",

        logradouro: "",

        numero: "",

        bairro: "",

        cidade: "",

        estado: "",

        uf: "",
      });

      setInformacoesAluno({
        problemasMobilidade: false,
        notificacaoAtiva: true,
        observacao: "",
      });

      setPacotes((prev) => prev.map((p) => ({ ...p, saldo: 0 })));
    }

    router.back();
  }

  function atualizarDadosPessoais(novos: Partial<DadosPessoais>) {
    setDadosPessoais((prev) => ({ ...prev, ...novos }));

    limparErros(Object.keys(novos));
  }

  function atualizarEndereco(novos: Partial<EnderecoForm>) {
    setEndereco((prev) => ({ ...prev, ...novos }));

    limparErros(Object.keys(novos));
  }

  function atualizarInformacoes(novos: Partial<InformacoesAluno>) {
    setInformacoesAluno((prev) => ({ ...prev, ...novos }));
  }

  function toggleSemNumero(checked: boolean) {
    setSemNumero(checked);

    atualizarEndereco({ numero: checked ? "0" : "" });
  }

  // Busca CEP no ViaCEP quando completa 8 dígitos.

  async function buscarCep(valor: string) {
    const cepLimpo = valor.replace(/\D/g, "");

    if (cepLimpo.length !== 8) return;

    try {
      const res = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);

      const data = await res.json();

      if (!data.erro) {
        atualizarEndereco({
          logradouro: data.logradouro || "",

          bairro: data.bairro || "",

          cidade: data.localidade || "",

          uf: data.uf || "",

          estado: data.estado || getEstadoNome(data.uf) || "",
        });
      } else {
        notify.warning(tr("x.cep_nao_encontrado_verifique_o_cep"));
      }
    } catch (err) {
      console.warn("Aviso ao buscar CEP:", err);

      notify.error(tr("x.erro_ao_buscar_cep_tente_novamente"));
    }
  }

  function manipularCep(valor: string) {
    const formatado = formatarCep(valor);

    atualizarEndereco({ cep: formatado });

    if (somenteDigitos(formatado).length === 8) void buscarCep(formatado);
  }

  function onChangeDate(_event: any, selected?: Date) {
    if (Platform.OS !== "ios") setShowDatePicker(false);

    if (!selected) return;

    atualizarDadosPessoais({ dataNascimento: dataParaIso(selected) });
  }

  function validarEtapa(): boolean {
    const novosErros: Erros = {};

    if (etapaAtual === 1) {
      if (!dadosPessoais.nomeCompleto.trim()) {
        novosErros.nomeCompleto = tr("x.nome_completo_e_obrigatorio");
      }

      if (!dadosPessoais.email.trim()) {
        novosErros.email = tr("x.email_e_obrigatorio");
      } else if (!validarEmail(dadosPessoais.email)) {
        novosErros.email = tr("x.email_invalido");
      }

      if (!dadosPessoais.cpf.trim()) {
        novosErros.cpf = tr("x.cpf_e_obrigatorio");
      } else if (!validarCpf(dadosPessoais.cpf)) {
        novosErros.cpf = tr("x.cpf_invalido");
      }

      if (!dadosPessoais.dataNascimento) {
        novosErros.dataNascimento = tr("x.data_de_nascimento_e_obrigatoria");
      } else {
        const hoje = new Date();

        hoje.setHours(0, 0, 0, 0);

        const nascimento = new Date(dadosPessoais.dataNascimento);

        if (nascimento >= hoje) {
          novosErros.dataNascimento =
            tr("x.data_de_nascimento_nao_pode_ser");
        } else {
          const anos =
            (hoje.getTime() - nascimento.getTime()) /
            (1000 * 60 * 60 * 24 * 365.25);

          if (anos > 120)
            novosErros.dataNascimento = tr("x.data_de_nascimento_invalida");
        }
      }

      if (!dadosPessoais.telefone.trim()) {
        novosErros.telefone = tr("x.telefone_e_obrigatorio");
      } else if (somenteDigitos(dadosPessoais.telefone).length < 10) {
        novosErros.telefone = tr("x.telefone_invalido_minimo_10_digitos");
      }
    }

    if (etapaAtual === 2) {
      const cepLimpo = somenteDigitos(endereco.cep);

      if (!endereco.cep.trim()) {
        novosErros.cep = tr("x.cep_e_obrigatorio");
      } else if (cepLimpo.length !== 8) {
        novosErros.cep = tr("x.cep_invalido_deve_ter_8_digitos");
      }

      if (!endereco.logradouro.trim())
        novosErros.logradouro = tr("x.logradouro_e_obrigatorio");

      if (!semNumero && !endereco.numero.trim())
        novosErros.numero = tr("x.numero_e_obrigatorio");

      if (!endereco.bairro.trim()) novosErros.bairro = tr("x.bairro_e_obrigatorio");

      if (!endereco.cidade.trim()) novosErros.cidade = tr("x.cidade_e_obrigatoria");

      if (!endereco.estado) novosErros.estado = tr("x.estado_e_obrigatorio");

      if (!endereco.uf) novosErros.uf = tr("x.uf_e_obrigatoria");
    }

    setErros(novosErros);

    return Object.keys(novosErros).length === 0;
  }

  function proximaEtapa() {
    if (validarEtapa()) {
      if (etapaAtual < 4) setEtapaAtual(etapaAtual + 1);
    } else {
      notify.warning(tr("x.preencha_todos_os_campos_obrigatorios_corr"));
    }
  }

  function etapaAnterior() {
    if (etapaAtual > 1) setEtapaAtual(etapaAtual - 1);
  }

  function irParaEtapa(numero: number) {
    if (numero <= etapaAtual && numero >= 1) setEtapaAtual(numero);
  }

  async function salvarAluno() {
    setCarregando(true);

    const payload = {
      nome: dadosPessoais.nomeCompleto || "",

      email: dadosPessoais.email || "",

      cpf: somenteDigitos(dadosPessoais.cpf),

      dataNascimento: dadosPessoais.dataNascimento || "",

      status: true,

      alunoComLimitacoesFisicas: !!informacoesAluno.problemasMobilidade,

      observacao: informacoesAluno.observacao || "",

      telefone: somenteDigitos(dadosPessoais.telefone),

      notificacaoAtiva: !!informacoesAluno.notificacaoAtiva,

      endereco: {
        rua: endereco.logradouro || "",

        numero: endereco.numero || "",

        bairro: endereco.bairro || "",

        cidade: endereco.cidade || "",

        estado: endereco.estado || "",

        cep: somenteDigitos(endereco.cep),

        uf: endereco.uf || "",
      },
    };

    try {
      let idSalvo: number | string | undefined = alunoId;
      let senhaProvisoria = "";

      if (isEditMode) {
        await api.patch(`api/alunos/${alunoId}`, payload);
      } else {
        // Como no professor: a senha provisória vai no cadastro e o backend a envia por e-mail.
        senhaProvisoria = Math.floor(100000 + Math.random() * 900000).toString();
        const resposta = await api.post("api/alunos", { ...payload, senha: senhaProvisoria });
        idSalvo = resposta.data?.id;
      }

      const pacoteSalvo = await salvarPacotes(idSalvo);

      if (isEditMode) {
        notify.success(tr("x.aluno_atualizado_com_sucesso"));
        if (!pacoteSalvo) {
          notify.warning(tr("x.o_pacote_de_aulas_nao_foi"));
        }
        sair();
      } else {
        Alert.alert(
          tr("x.aluno_cadastrado_com_sucesso"),
          `Nome: ${dadosPessoais.nomeCompleto}\nEmail (login): ${dadosPessoais.email}\n\n` +
            tr("x.senha_provisoria_nenviada_por_e_mail", { v0: senhaProvisoria }) +
            (pacoteSalvo
              ? ""
              : tr("x.n_no_pacote_de_aulas_nao")),
          [{ text: tr("x.ok_entendi"), onPress: sair }],
        );
      }
    } catch (error: any) {
      console.warn("Aviso ao salvar aluno:", error);

      const dados = error?.response?.data;
      const msgServidor =
        typeof dados === "string" ? dados : dados?.erro || dados?.message || "";
      notify.error(
        msgServidor ||
          (isEditMode
            ? tr("x.nao_foi_possivel_atualizar_o_aluno")
            : tr("x.nao_foi_possivel_cadastrar_o_aluno")),
      );
    } finally {
      setCarregando(false);
    }
  }

  if (carregandoDados) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#f77433" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top > 0 ? insets.top + 6 : 14 }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity style={styles.backButton} onPress={sair}>
            <Feather name="arrow-left" size={22} color={colors.text} />
          </TouchableOpacity>

          <Text style={styles.title}>
            {isEditMode ? tr("x.editar_aluno") : tr("x.cadastrar_aluno")}
          </Text>

          <View style={styles.stepBadge}>
            <Text style={styles.stepBadgeText}>
              {tr("x.etapa_de", { v0: etapaAtual, v1: ETAPAS().length })}
            </Text>
          </View>
        </View>

        <StepIndicator
          etapas={ETAPAS()}
          etapaAtual={etapaAtual}
          onIrParaEtapa={irParaEtapa}
        />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {etapaAtual === 1 && (
          <EtapaCard
            icone="user"
            titulo={tr("x.dados_pessoais")}
            subtitulo={tr("x.informacoes_basicas_do_aluno")}
          >
            <Campo
              label={tr("x.nome_completo")}
              obrigatorio
              erro={erros.nomeCompleto}
              icone="user"
              value={dadosPessoais.nomeCompleto}
              onChangeText={(v) => atualizarDadosPessoais({ nomeCompleto: v })}
              placeholder={tr("x.digite_o_nome_completo")}
            />

            <Campo
              label={tr("x.email")}
              obrigatorio
              erro={erros.email}
              icone="mail"
              value={dadosPessoais.email}
              onChangeText={(v) => atualizarDadosPessoais({ email: v })}
              placeholder={tr("x.digite_o_e_mail")}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Campo
              label="CPF"
              obrigatorio
              erro={erros.cpf}
              icone="credit-card"
              value={dadosPessoais.cpf}
              onChangeText={(v) =>
                atualizarDadosPessoais({ cpf: formatarCpf(v) })
              }
              placeholder="000.000.000-00"
              keyboardType="number-pad"
              maxLength={14}
            />

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                {tr("x.data_de_nascimento_2")}<Text style={styles.required}> *</Text>
              </Text>

              <TouchableOpacity
                style={[
                  styles.inputContainer,
                  erros.dataNascimento && styles.inputError,
                ]}
                onPress={() => setShowDatePicker(true)}
                activeOpacity={0.7}
              >
                <Feather
                  name="calendar"
                  size={18}
                  color="#94a3b8"
                  style={styles.inputIcon}
                />

                <Text
                  style={[
                    styles.input,
                    !dadosPessoais.dataNascimento && styles.placeholderText,
                  ]}
                >
                  {formatarDataBr(dadosPessoais.dataNascimento) || tr("x.formato_data")}
                </Text>
              </TouchableOpacity>

              {erros.dataNascimento ? (
                <Text style={styles.errorText}>{erros.dataNascimento}</Text>
              ) : null}

              {showDatePicker && (
                <DateTimePicker
                  value={isoParaData(dadosPessoais.dataNascimento)}
                  mode="date"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  maximumDate={new Date()}
                  onValueChange={onChangeDate}
                  onDismiss={() => setShowDatePicker(false)}
                />
              )}
            </View>

            <Campo
              label={tr("x.telefone")}
              obrigatorio
              erro={erros.telefone}
              icone="phone"
              value={dadosPessoais.telefone}
              onChangeText={(v) =>
                atualizarDadosPessoais({ telefone: formatarTelefone(v) })
              }
              placeholder="(00) 00000-0000"
              keyboardType="phone-pad"
              maxLength={16}
            />
          </EtapaCard>
        )}

        {etapaAtual === 2 && (
          <EtapaCard
            icone="map-pin"
            titulo={tr("x.endereco")}
            subtitulo={tr("x.local_de_residencia_do_aluno")}
          >
            <Campo
              label="CEP"
              obrigatorio
              erro={erros.cep}
              icone="map-pin"
              value={endereco.cep}
              onChangeText={manipularCep}
              placeholder="00000-000"
              keyboardType="number-pad"
              maxLength={9}
            />

            <Campo
              label={tr("x.logradouro")}
              obrigatorio
              erro={erros.logradouro}
              icone="map-pin"
              value={endereco.logradouro}
              onChangeText={(v) => atualizarEndereco({ logradouro: v })}
              placeholder={tr("x.rua_antonio_candido_de_alvarenga")}
            />

            <Campo
              label={tr("x.numero")}
              obrigatorio={!semNumero}
              erro={erros.numero}
              icone="hash"
              value={semNumero ? "S/N" : endereco.numero}
              onChangeText={(v) => atualizarEndereco({ numero: v })}
              placeholder="539"
              keyboardType="number-pad"
              editable={!semNumero}
            />

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => toggleSemNumero(!semNumero)}
              activeOpacity={0.7}
            >
              <View
                style={[styles.checkbox, semNumero && styles.checkboxChecked]}
              >
                {semNumero && <Feather name="check" size={14} color="#fff" />}
              </View>

              <Text style={styles.checkboxLabel}>{tr("x.sem_numero")}</Text>
            </TouchableOpacity>

            <Campo
              label={tr("x.bairro")}
              obrigatorio
              erro={erros.bairro}
              icone="map-pin"
              value={endereco.bairro}
              onChangeText={(v) => atualizarEndereco({ bairro: v })}
              placeholder={tr("x.perus")}
            />

            <Campo
              label={tr("x.cidade")}
              obrigatorio
              erro={erros.cidade}
              icone="map-pin"
              value={endereco.cidade}
              onChangeText={(v) => atualizarEndereco({ cidade: v })}
              placeholder={tr("x.sao_paulo")}
            />

            <Campo
              label={tr("x.estado")}
              obrigatorio
              erro={erros.estado}
              icone="map"
              value={endereco.estado}
              onChangeText={(v) => atualizarEndereco({ estado: v })}
              placeholder={tr("x.sao_paulo")}
              editable={false}
            />

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                UF<Text style={styles.required}> *</Text>
              </Text>

              <TouchableOpacity
                style={[styles.inputContainer, erros.uf && styles.inputError]}
                onPress={() => setShowUfModal(true)}
                activeOpacity={0.7}
              >
                <Feather
                  name="flag"
                  size={18}
                  color={colors.textMuted}
                  style={styles.inputIcon}
                />

                <Text
                  style={[styles.input, !endereco.uf && styles.placeholderText]}
                >
                  {endereco.uf || tr("x.selecione")}
                </Text>

                <Feather name="chevron-down" size={18} color={colors.textMuted} />
              </TouchableOpacity>

              {erros.uf ? (
                <Text style={styles.errorText}>{erros.uf}</Text>
              ) : null}
            </View>
          </EtapaCard>
        )}

        {etapaAtual === 3 && (
          <EtapaCard
            icone="clipboard"
            titulo={tr("x.informacoes_do_aluno")}
            subtitulo={tr("x.dados_de_saude_e_observacoes")}
          >
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>{tr("x.problema_de_mobilidade_2")}</Text>

              <Switch
                value={informacoesAluno.problemasMobilidade}
                onValueChange={(v) =>
                  atualizarInformacoes({ problemasMobilidade: v })
                }
                trackColor={{ false: isDark ? "#334155" : "#cbd5e1", true: "#f77433" }}
                thumbColor="#fff"
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>
                {tr("x.ativar_notificacoes_por_e_mail")}
              </Text>

              <Switch
                value={informacoesAluno.notificacaoAtiva}
                onValueChange={(v) =>
                  atualizarInformacoes({ notificacaoAtiva: v })
                }
                trackColor={{ false: isDark ? "#334155" : "#cbd5e1", true: "#f77433" }}
                thumbColor="#fff"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{tr("x.pacote_de_aulas")}</Text>
              <Text style={styles.pacoteAjuda}>
                Quantas aulas o aluno tem em cada especialidade. A aula é descontada ao agendar; o
                sistema avisa quando o aluno passa do pacote, mas não bloqueia o agendamento.
              </Text>
              {pacotes.length === 0 ? (
                <Text style={styles.pacoteAjuda}>{tr("x.nenhuma_especialidade_cadastrada")}</Text>
              ) : (
                pacotes.map((p) => (
                  <View key={p.especialidadeId} style={styles.pacoteLinha}>
                    <Text style={styles.pacoteNome}>{p.especialidade}</Text>
                    <TextInput
                      style={styles.pacoteInput}
                      value={String(p.saldo)}
                      onChangeText={(v) => atualizarPacote(p.especialidadeId, v)}
                      keyboardType="number-pad"
                      accessibilityLabel={tr("x.aulas_de", { v0: p.especialidade })}
                    />
                  </View>
                ))
              )}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>{tr("x.observacoes")}</Text>

              <TextInput
                style={styles.textarea}
                value={informacoesAluno.observacao}
                onChangeText={(v) => atualizarInformacoes({ observacao: v })}
                placeholder={tr("x.digite_observacoes_sobre_o_aluno")}
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
              />
            </View>
          </EtapaCard>
        )}

        {etapaAtual === 4 && (
          <EtapaCard
            icone="check-circle"
            titulo={tr("x.revisao_e_confirmacao")}
            subtitulo={tr("x.verifique_se_tudo_esta_correto_antes_2")}
          >
            <SecaoRevisao titulo={tr("x.dados_pessoais")}>
              <LinhaInfo label={tr("x.nome")} valor={dadosPessoais.nomeCompleto} />

              <LinhaInfo label={tr("x.email")} valor={dadosPessoais.email} />

              <LinhaInfo label="CPF" valor={dadosPessoais.cpf} />

              <LinhaInfo
                label={tr("x.data_de_nascimento")}
                valor={formatarDataBr(dadosPessoais.dataNascimento)}
              />

              <LinhaInfo label={tr("x.telefone")} valor={dadosPessoais.telefone} />
            </SecaoRevisao>

            <SecaoRevisao titulo={tr("x.endereco")}>
              <LinhaInfo label="CEP" valor={endereco.cep} />

              <LinhaInfo label={tr("x.logradouro")} valor={endereco.logradouro} />

              <LinhaInfo label={tr("x.numero")} valor={endereco.numero} />

              <LinhaInfo label={tr("x.bairro")} valor={endereco.bairro} />

              <LinhaInfo label={tr("x.cidade")} valor={endereco.cidade} />

              <LinhaInfo label={tr("x.estado")} valor={endereco.estado} />

              <LinhaInfo label="UF" valor={endereco.uf} />
            </SecaoRevisao>

            <SecaoRevisao titulo={tr("x.informacoes_do_aluno")}>
              <LinhaInfo
                label={tr("x.problema_de_mobilidade")}
                valor={informacoesAluno.problemasMobilidade ? tr("x.sim") : tr("x.nao")}
              />

              <LinhaInfo
                label={tr("x.notificacoes_por_e_mail")}
                valor={
                  informacoesAluno.notificacaoAtiva ? tr("x.ativado") : tr("x.desativado")
                }
              />

              {pacotes.map((p) => (
                <LinhaInfo
                  key={p.especialidadeId}
                  label={`Pacote · ${p.especialidade}`}
                  valor={`${p.saldo} ${p.saldo === 1 ? tr("x.aula_min") : tr("x.aulas_min")}`}
                />
              ))}

              <LinhaInfo
                label={tr("x.observacoes")}
                valor={
                  informacoesAluno.observacao || tr("x.nenhuma_observacao_registrada")
                }
              />
            </SecaoRevisao>
          </EtapaCard>
        )}

        {/* Ações */}

        <View style={styles.actions}>
          {etapaAtual > 1 && (
            <TouchableOpacity
              style={styles.btnBack}
              onPress={etapaAnterior}
              disabled={carregando}
            >
              <Feather name="arrow-left" size={16} color={colors.textSecondary} />

              <Text style={styles.btnBackText}>{tr("x.voltar")}</Text>
            </TouchableOpacity>
          )}

          {etapaAtual < 4 ? (
            <TouchableOpacity
              style={[styles.btnNext, etapaAtual === 1 && styles.btnFull]}
              onPress={proximaEtapa}
            >
              <Text style={styles.btnNextText}>{tr("x.proximo")}</Text>

              <Feather name="arrow-right" size={16} color="#fff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.btnFinish, carregando && styles.btnDisabled]}
              onPress={salvarAluno}
              disabled={carregando}
            >
              {carregando ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Feather name="check" size={18} color="#fff" />

                  <Text style={styles.btnFinishText}>
                    {tr("x.confirmar_e")} {isEditMode ? tr("x.salvar") : tr("x.cadastrar")}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Modal de seleção de UF */}

      <Modal
        visible={showUfModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowUfModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowUfModal(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{tr("x.selecione_a_uf")}</Text>

            <FlatList
              data={UFS}
              keyExtractor={(item) => item}
              numColumns={4}
              columnWrapperStyle={styles.ufRow}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.ufChip,
                    endereco.uf === item && styles.ufChipSelected,
                  ]}
                  onPress={() => {
                    atualizarEndereco({
                      uf: item,
                      estado: getEstadoNome(item),
                    });

                    setShowUfModal(false);
                  }}
                >
                  <Text
                    style={[
                      styles.ufChipText,
                      endereco.uf === item && styles.ufChipTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
}

// --- Subcomponentes ---

function EtapaCard({
  icone,
  titulo,
  subtitulo,
  children,
}: {
  icone: keyof typeof Feather.glyphMap;
  titulo: string;
  subtitulo: string;
  children: React.ReactNode;
}) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  return (
    <View style={styles.card}>
      <View style={styles.etapaHeader}>
        <View style={styles.etapaIcon}>
          <Feather name={icone} size={18} color="#f77433" />
        </View>

        <View style={styles.etapaTitleGroup}>
          <Text style={styles.etapaTitle}>{titulo}</Text>
          <Text style={styles.etapaSubtitle}>{subtitulo}</Text>
        </View>
      </View>

      {children}
    </View>
  );
}

function Campo({
  label,
  obrigatorio,
  erro,
  icone,
  editable = true,
  ...inputProps
}: {
  label: string;
  obrigatorio?: boolean;
  erro?: string;
  icone: keyof typeof Feather.glyphMap;
  editable?: boolean;
} & React.ComponentProps<typeof TextInput>) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>
        {label}
        {obrigatorio ? <Text style={styles.required}> *</Text> : null}
      </Text>

      <View
        style={[
          styles.inputContainer,
          !editable && styles.inputDisabled,
          erro && styles.inputError,
        ]}
      >
        <Feather
          name={icone}
          size={18}
          color={colors.textMuted}
          style={styles.inputIcon}
        />

        <TextInput
          style={styles.input}
          placeholderTextColor={colors.textMuted}
          editable={editable}
          {...inputProps}
        />
      </View>

      {erro ? <Text style={styles.errorText}>{erro}</Text> : null}
    </View>
  );
}

function SecaoRevisao({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  return (
    <View style={styles.secaoRevisao}>
      <Text style={styles.secaoTitulo}>{titulo}</Text>
      {children}
    </View>
  );
}

function LinhaInfo({ label, valor }: { label: string; valor?: string }) {
  const { colors, isDark } = useTheme();
  useIdioma();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  return (
    <View style={styles.linhaInfo}>
      <Text style={styles.linhaLabel}>{label}</Text>
      <Text style={styles.linhaValor}>{valor || "---"}</Text>
    </View>
  );
}

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
    },
    header: {
      backgroundColor: colors.surfaceCard,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    headerTop: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    title: {
      flex: 1,
      fontSize: 18,
      fontWeight: "bold",
      color: colors.text,
      marginLeft: 12,
    },
    stepBadge: {
      backgroundColor: isDark ? "rgba(247, 116, 51, 0.15)" : "#fff3eb",
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    stepBadgeText: { fontSize: 12, color: colors.primary, fontWeight: "600" },
    stepper: { flexDirection: "row", alignItems: "center" },
    stepWrapper: { flexDirection: "row", alignItems: "center", flex: 1 },
    stepCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceSubtle,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 2,
      borderColor: colors.borderSubtle,
    },
    stepCircleActive: { backgroundColor: colors.surfaceCard, borderColor: colors.primary },
    stepCircleCompleted: { backgroundColor: colors.primary, borderColor: colors.primary },
    stepNumber: { fontSize: 14, fontWeight: "700", color: colors.textMuted },
    stepNumberActive: { color: colors.primary },
    stepLine: {
      flex: 1,
      height: 2,
      backgroundColor: colors.borderSubtle,
      marginHorizontal: 4,
    },
    stepLineCompleted: { backgroundColor: colors.primary },
    scroll: { flex: 1 },
    scrollContent: { padding: 16, paddingBottom: 48 },
    card: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 20,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.2 : 0.04,
      shadowRadius: 8,
      elevation: 2,
    },
    etapaHeader: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
    etapaIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: isDark ? "rgba(247, 116, 51, 0.15)" : "#fff3eb",
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    etapaTitleGroup: { flex: 1 },
    etapaTitle: { fontSize: 18, fontWeight: "bold", color: colors.text },
    etapaSubtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
    inputGroup: { marginBottom: 16 },
    pacoteAjuda: { fontSize: 12, lineHeight: 17, color: colors.textSecondary, marginBottom: 10 },
    pacoteLinha: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    pacoteNome: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.text },
    pacoteInput: {
      width: 72,
      textAlign: "center",
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
      paddingVertical: 8,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.surfaceCard,
    },
    label: { fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 8 },
    required: { color: "#ef4444" },
    inputContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      paddingHorizontal: 14,
    },
    inputDisabled: { backgroundColor: isDark ? colors.surfaceCard : "#f1f5f9" },
    inputError: { borderColor: "#ef4444" },
    inputIcon: { marginRight: 10 },
    input: { flex: 1, paddingVertical: 12, fontSize: 15, color: colors.text },
    placeholderText: { color: colors.textMuted },
    errorText: { fontSize: 12, color: "#ef4444", marginTop: 4 },
    checkboxRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: -6,
      marginBottom: 16,
      gap: 8,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: colors.borderSubtle,
      justifyContent: "center",
      alignItems: "center",
    },
    checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
    checkboxLabel: { fontSize: 14, color: colors.text, fontWeight: "500" },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
    },
    switchLabel: {
      flex: 1,
      fontSize: 15,
      fontWeight: "500",
      color: colors.text,
      paddingRight: 12,
    },
    textarea: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      padding: 14,
      fontSize: 15,
      color: colors.text,
      minHeight: 120,
    },
    secaoRevisao: { marginBottom: 20 },
    secaoTitulo: {
      fontSize: 15,
      fontWeight: "bold",
      color: colors.primary,
      marginBottom: 10,
      paddingBottom: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    linhaInfo: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingVertical: 9,
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    linhaLabel: { fontSize: 13, color: colors.textMuted, fontWeight: "500" },
    linhaValor: {
      fontSize: 14,
      color: colors.text,
      fontWeight: "600",
      flex: 1,
      textAlign: "right",
    },
    actions: { flexDirection: "row", gap: 12, marginTop: 4 },
    btnBack: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 12,
      paddingVertical: 15,
      paddingHorizontal: 20,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    btnBackText: { color: colors.text, fontSize: 15, fontWeight: "bold" },
    btnNext: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 15,
    },
    btnFull: { flex: 1 },
    btnNextText: { color: "#fff", fontSize: 15, fontWeight: "bold" },
    btnFinish: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: "#16a34a",
      borderRadius: 12,
      paddingVertical: 15,
    },
    btnDisabled: { opacity: 0.6 },
    btnFinishText: { color: "#fff", fontSize: 15, fontWeight: "bold" },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    modalContent: {
      backgroundColor: colors.surfaceCard,
      borderRadius: 16,
      padding: 20,
      width: "100%",
      maxHeight: "70%",
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: "bold",
      color: colors.text,
      marginBottom: 16,
    },
    ufRow: { gap: 8, marginBottom: 8 },
    ufChip: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 10,
      backgroundColor: colors.surfaceSubtle,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    ufChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    ufChipText: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
    ufChipTextSelected: { color: "#fff" },
  });
