import { alertas, digitar, falhar, navegacao, nos, parametros, renderizar, screen, sessao, tocar } from "../apoio/ambiente";
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n, { tr } from "@/i18n";
import api from "@/services/api";
import { STORAGE_KEY_REMEMBER_SESSION } from "@/contexts/AuthContext";
import LoginScreen from "../../app/(public)/login";
import EsqueciSenha from "../../app/(public)/esqueci-senha";
import CodigoVerificacao from "../../app/(public)/codigo-verificacao";
import NovaSenha from "../../app/(public)/nova-senha";
import RedefinirSenha from "../../app/(public)/redefinir-senha";

const m = api as unknown as Record<string, jest.Mock>;
const t = (k: string) => String(i18n.t(k));
const viuAlerta = (texto: string) => alertas.vistos.some((a) => a.includes(texto));
const chamadas = (metodo: string, padrao: RegExp) => m[metodo].mock.calls.filter(([u]) => padrao.test(u));

beforeEach(async () => {
  await AsyncStorage.clear();
  Object.values(m).forEach((f) => (f as any)?.mockClear?.());
  for (const k of Object.keys(parametros)) delete (parametros as any)[k];
});

describe("Login", () => {
  async function irParaLogin() {
    await renderizar(<LoginScreen />);
    await tocar(screen.getByText(t("login.jaTenhoConta")));
    return screen.findByPlaceholderText(t("login.emailPh"), {}, { timeout: 4000 });
  }

  it("valida os campos, entra lembrando o e-mail e vai para a home", async () => {
    await irParaLogin();
    await tocar(screen.getByText(t("login.entrar")));
    expect(viuAlerta(t("login.digiteEmail"))).toBe(true);

    await digitar(screen.getByPlaceholderText(t("login.emailPh")), "  ana@studio.com ");
    await tocar(screen.getByText(t("login.entrar")));
    expect(viuAlerta(t("login.digiteSenha"))).toBe(true);

    await digitar(screen.getByPlaceholderText(t("login.senhaPh")), "segredo-de-teste");
    await tocar(screen.getByText(t("login.lembrar")));
    await tocar(screen.getByText(t("login.entrar")));

    expect(sessao.login).toHaveBeenCalledWith("ana@studio.com", "segredo-de-teste", true);
    expect(await AsyncStorage.getItem("@onepilates_saved_email")).toBe("ana@studio.com");
    expect(navegacao.replace).toHaveBeenCalledWith("/");
  });

  it("mostra o erro do servidor e manda o primeiro acesso para criar a senha", async () => {
    await irParaLogin();
    await digitar(screen.getByPlaceholderText(t("login.emailPh")), "ana@studio.com");
    await digitar(screen.getByPlaceholderText(t("login.senhaPh")), "errada");

    sessao.login.mockResolvedValueOnce({ success: false, message: "Usuário ou senha inválidos" });
    await tocar(screen.getByText(t("login.entrar")));
    expect(viuAlerta("Usuário ou senha inválidos")).toBe(true);
    expect(navegacao.replace).not.toHaveBeenCalled();

    sessao.login.mockResolvedValueOnce({ success: true, primeiroAcesso: true });
    await tocar(screen.getByText(t("login.entrar")));
    expect(navegacao.replace).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: expect.stringContaining("nova-senha") }),
    );
    expect(await AsyncStorage.getItem("@onepilates_saved_email")).toBeNull();
  });

  it("carrega o e-mail lembrado, abre a ajuda, o esqueci a senha e volta", async () => {
    await AsyncStorage.setItem(STORAGE_KEY_REMEMBER_SESSION, "true");
    await AsyncStorage.setItem("@onepilates_saved_email", "duda@studio.com");
    await renderizar(<LoginScreen />);

    await tocar(screen.getByText(t("login.comoFunciona")));
    expect(screen.getByText(t("login.acessoEquipe"))).toBeTruthy();

    await tocar(screen.getByText(t("login.jaTenhoConta")));
    expect(await screen.findByDisplayValue("duda@studio.com", {}, { timeout: 4000 })).toBeTruthy();

    await tocar(screen.getByText(t("login.esqueceu")));
    expect(navegacao.push).toHaveBeenCalledWith("/(public)/esqueci-senha");
  });
});

describe("Esqueci a senha", () => {
  it("pede o e-mail, envia o código e trata erro", async () => {
    await renderizar(<EsqueciSenha />);
    await tocar(screen.getByText(tr("x.enviar_codigo")));
    expect(chamadas("post", /criarCodigoVerificacao/)).toHaveLength(0);

    await digitar(screen.getByPlaceholderText("seu@email.com"), " carlos@studio.com ");
    await tocar(screen.getByText(tr("x.enviar_codigo")));
    expect(chamadas("post", /criarCodigoVerificacao/)[0][1]).toEqual({ email: "carlos@studio.com" });
    expect(navegacao.push).toHaveBeenCalledWith(
      expect.objectContaining({ params: expect.objectContaining({ email: "carlos@studio.com" }) }),
    );

    falhar("post", /criarCodigoVerificacao/, 404, { erro: "E-mail não cadastrado" });
    await tocar(screen.getByText(tr("x.enviar_codigo")));
    expect(viuAlerta("E-mail não cadastrado")).toBe(true);

    await tocar(screen.getByText(tr("x.voltar_ao_login")));
    expect(navegacao.back).toHaveBeenCalled();
  });
});

describe("Código de verificação", () => {
  async function preencher(codigo: string) {
    const caixas = nos("TextInput");
    for (let i = 0; i < codigo.length; i++) await digitar(caixas[i], codigo[i]);
  }

  it("exige o código completo, valida e segue para a nova senha", async () => {
    parametros.email = "carlos@studio.com";
    await renderizar(<CodigoVerificacao />);
    expect(screen.getByText("carlos@studio.com")).toBeTruthy();

    await tocar(screen.getByText(tr("x.confirmar_codigo")));
    expect(viuAlerta(tr("x.codigo_incompleto"))).toBe(true);

    await digitar(nos("TextInput")[0], "#"); // caractere inválido é ignorado
    await preencher("ab12c");
    expect(screen.getByDisplayValue("A")).toBeTruthy();
    await tocar(screen.getByText(tr("x.confirmar_codigo")));
    expect(chamadas("post", /validarCodigo/)[0][1]).toEqual({ email: "carlos@studio.com", codigo: "AB12C" });
    expect(navegacao.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/(public)/nova-senha" }));
  });

  it("mostra código errado e reenvia o código", async () => {
    parametros.email = "carlos@studio.com";
    await renderizar(<CodigoVerificacao />);
    await preencher("ZZZZZ");
    falhar("post", /validarCodigo/, 400, { erro: "Código expirado" });
    await tocar(screen.getByText(tr("x.confirmar_codigo")));
    expect(viuAlerta("Código expirado")).toBe(true);

    await tocar(screen.getByText(tr("x.reenviar_codigo")));
    expect(chamadas("post", /criarCodigoVerificacao/)).toHaveLength(1);
    expect(viuAlerta(tr("x.codigo_reenviado"))).toBe(true);
    expect(screen.queryByDisplayValue("Z")).toBeNull();

    falhar("post", /criarCodigoVerificacao/, 500, {});
    await tocar(screen.getByText(tr("x.reenviar_codigo")));
    expect(viuAlerta(tr("x.nao_foi_possivel_reenviar_o_codigo"))).toBe(true);
  });

  it("sem e-mail não reenvia", async () => {
    await renderizar(<CodigoVerificacao />);
    await tocar(screen.getByText(tr("x.reenviar_codigo")));
    expect(viuAlerta(tr("x.email_nao_encontrado_reinicie"))).toBe(true);
    expect(chamadas("post", /criarCodigoVerificacao/)).toHaveLength(0);
  });
});

describe.each([
  ["Nova senha", NovaSenha],
  ["Redefinir senha", RedefinirSenha],
])("%s", (_nome, Tela) => {
  const SENHA_FORTE = "Pilates@2026x";

  it("confere as regras, a confirmação e salva a senha pela recuperação", async () => {
    parametros.email = "carlos@studio.com";
    sessao.user = null;
    await renderizar(<Tela />);
    expect(screen.getByText(tr("x.criar_nova_senha"))).toBeTruthy();

    await digitar(screen.getByPlaceholderText(tr("x.digite_sua_nova_senha")), "fraca");
    await tocar(screen.getByText(tr("x.atualizar_senha")));
    expect(viuAlerta(tr("x.senha_requisitos_minimos"))).toBe(true);

    await digitar(screen.getByPlaceholderText(tr("x.digite_sua_nova_senha")), SENHA_FORTE);
    await digitar(screen.getByPlaceholderText(tr("x.repita_a_nova_senha")), "Outra@2026x");
    await tocar(screen.getByText(tr("x.atualizar_senha")));
    expect(chamadas("post", /alterarSenha/)).toHaveLength(0);

    await digitar(screen.getByPlaceholderText(tr("x.repita_a_nova_senha")), SENHA_FORTE);
    await tocar(screen.getByText(tr("x.atualizar_senha")));
    expect(chamadas("post", /alterarSenha/)[0][1]).toEqual({ senha: SENHA_FORTE, email: "carlos@studio.com" });
    expect(navegacao.replace).toHaveBeenCalledWith("/(public)/login");
  });

  it("no primeiro acesso entra no app, e mostra o erro do servidor", async () => {
    parametros.primeiroAcesso = "1";
    sessao.user = { id: 1, email: "ana@studio.com", primeiroAcesso: true };
    await renderizar(<Tela />);
    expect(screen.getByText(tr("x.primeiro_acesso"))).toBeTruthy();

    await digitar(screen.getByPlaceholderText(tr("x.digite_sua_nova_senha")), SENHA_FORTE);
    await digitar(screen.getByPlaceholderText(tr("x.repita_a_nova_senha")), SENHA_FORTE);

    falhar("post", /alterarSenha/, 400, { erro: "Senha já usada" });
    await tocar(screen.getByText(tr("x.definir_senha_e_entrar")));
    expect(viuAlerta("Senha já usada")).toBe(true);

    m.post.mockResolvedValueOnce({ data: {} });
    await tocar(screen.getByText(tr("x.definir_senha_e_entrar")));
    expect(chamadas("post", /alterarSenha/).at(-1)[1]).toEqual({ senha: SENHA_FORTE, email: "ana@studio.com" });
    expect(navegacao.replace).toHaveBeenCalledWith("/");
  });
});
