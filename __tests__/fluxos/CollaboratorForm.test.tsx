import { alertas, digitar, falhar, galeria, navegacao, renderizar, responder, screen, tocar } from "../apoio/ambiente";
import React from "react";
import { tr } from "@/i18n";
import api from "@/services/api";
import CollaboratorForm from "@/components/CollaboratorForm";

const post = (api as any).post as jest.Mock;

async function preencherEtapa1() {
  await digitar(screen.getByPlaceholderText(tr("x.digite_o_nome_completo")), "Bia Costa");
  await digitar(screen.getByPlaceholderText(tr("x.digite_o_e_mail")), "bia@exemplo.com");
  await digitar(screen.getByPlaceholderText("000.000.000-00"), "52998224725");
  await tocar(screen.getByText(tr("x.formato_data")));
  await tocar(screen.getByTestId("seletor-data"));
  await digitar(screen.getByPlaceholderText("(00) 00000-0000"), "11987654321");
}

describe("CollaboratorForm", () => {
  it("valida cada etapa e cadastra um professor", async () => {
    await renderizar(<CollaboratorForm role="professor" />);
    await tocar(screen.getByText(tr("x.proximo")));
    expect(screen.getByText(tr("x.nome_obrigatorio"))).toBeTruthy();
    await digitar(screen.getByPlaceholderText(tr("x.digite_o_e_mail")), "invalido");
    await digitar(screen.getByPlaceholderText("000.000.000-00"), "11111111111");
    await digitar(screen.getByPlaceholderText("(00) 00000-0000"), "1199");
    await tocar(screen.getByText(tr("x.proximo")));
    expect(screen.getByText(tr("x.email_invalido"))).toBeTruthy();
    expect(screen.getByText(tr("x.cpf_invalido"))).toBeTruthy();

    await preencherEtapa1();
    await tocar(screen.getByText(tr("x.proximo")));

    // etapa 2: endereço pelo CEP
    await tocar(screen.getByText(tr("x.proximo")));
    expect(screen.getByText(tr("x.cep_e_obrigatorio"))).toBeTruthy();
    await digitar(screen.getByPlaceholderText("00000-000"), "01310100");
    await digitar(screen.getByPlaceholderText("539"), "12");
    await tocar(screen.getByText(tr("x.proximo")));

    // etapa 3: cargo e especialidade
    await tocar(screen.getByText(tr("x.proximo")));
    expect(screen.getByText(tr("x.cargo_obrigatorio"))).toBeTruthy();
    await digitar(screen.getByPlaceholderText(tr("x.ex_fisioterapeuta_professor_de_pilates_sec")), "Fisioterapeuta");
    await tocar(screen.getByText("Pilates"));
    await tocar(screen.getByText("RPG"));
    await tocar(screen.getByText("RPG"));
    await digitar(screen.getByPlaceholderText(tr("x.informacoes_adicionais_sobre_o_colaborador")), "Turno da manhã");
    await tocar(screen.getByText(tr("x.proximo")));

    // etapa 4: revisão
    expect(screen.getByText("Bia Costa")).toBeTruthy();
    await tocar(screen.getByText(tr("x.voltar")));
    await tocar(screen.getByText(tr("x.proximo")));
    await tocar(screen.getByText(tr("x.confirmar_e_cadastrar")));
    expect(post.mock.calls.some(([url]) => /professores/.test(url))).toBe(true);
    expect(navegacao.back).toHaveBeenCalled();
  });

  it("secretária com foto, sem número, CEP inválido e envio da foto depois do cadastro", async () => {
    post.mockClear();
    await renderizar(<CollaboratorForm role="secretaria" />);

    galeria.permitido = false;
    await tocar(screen.getByText(tr("x.selecione_a_foto_de_perfil")));
    galeria.permitido = true;
    galeria.resultado = { canceled: false, assets: [{ uri: "file://grande.jpg", fileSize: 20 * 1024 * 1024 }] };
    await tocar(screen.getByText(tr("x.selecione_a_foto_de_perfil")));
    galeria.resultado = { canceled: false, assets: [{ uri: "file://foto.jpg", fileSize: 2000, mimeType: "image/jpeg", fileName: "foto.jpg" }] };
    await tocar(screen.getByText(tr("x.selecione_a_foto_de_perfil")));

    await preencherEtapa1();
    await tocar(screen.getByText(tr("x.proximo")));
    await digitar(screen.getByPlaceholderText("00000-000"), "0131");
    await tocar(screen.getByText(tr("x.proximo")));
    expect(screen.getByText(tr("x.cep_invalido_deve_ter_8_digitos"))).toBeTruthy();
    await digitar(screen.getByPlaceholderText("00000-000"), "01310100");
    await tocar(screen.getByText(tr("x.sem_numero")));
    await tocar(screen.getByText(tr("x.proximo")));
    await digitar(screen.getByPlaceholderText(tr("x.ex_fisioterapeuta_professor_de_pilates_sec")), "Secretária");
    await tocar(screen.getByText(tr("x.proximo")));

    responder("post", /^api\/secretarias$/, { id: 9 });
    await tocar(screen.getByText(tr("x.confirmar_e_cadastrar")));
    const cadastro = post.mock.calls.find(([u]) => u === "api/secretarias");
    expect(cadastro[1]).toEqual(expect.objectContaining({ cargo: "Secretária", role: "SECRETARIA", endereco: expect.objectContaining({ numero: "0", cep: "01310100" }) }));
    expect(post.mock.calls.some(([u]) => u === "api/secretarias/9/uploadFoto")).toBe(true);
    expect(alertas.vistos.some((a) => a.includes(tr("x.colaborador_cadastrado_com_sucesso")))).toBe(true);
  });

  it.each([
    [409, "x.cpf_ou_email_ja_cadastrado_no"],
    [400, "x.dados_invalidos_verifique_os_campos_e"],
    [401, "x.sessao_expirada_faca_login_novamente"],
  ])("mostra o erro do cadastro (status %s) e o CEP não encontrado", async (status, chave) => {
    falhar("post", /^api\/professores$/, status as number, {});
    (globalThis as any).fetch = jest.fn(() => Promise.resolve({ json: () => Promise.resolve({ erro: true }) }));
    await renderizar(<CollaboratorForm role="professor" />);
    await preencherEtapa1();
    await tocar(screen.getByText(tr("x.proximo")));
    await digitar(screen.getByPlaceholderText("00000-000"), "99999999");
    expect(alertas.vistos.some((a) => a.includes(tr("x.cep_nao_encontrado_verifique_o_cep")))).toBe(true);
    // sem o ViaCEP, preenche o endereço à mão
    await digitar(screen.getByPlaceholderText(tr("x.rua_antonio_candido_de_alvarenga")), "Rua A");
    await digitar(screen.getByPlaceholderText("539"), "10");
    await digitar(screen.getByPlaceholderText(tr("x.perus")), "Centro");
    await digitar(screen.getAllByPlaceholderText(tr("x.sao_paulo"))[0], "Osasco");
    await tocar(screen.getByText(tr("x.selecione")));
    await tocar(screen.getByText("SP"));
    await tocar(screen.getByText(tr("x.proximo")));
    await digitar(screen.getByPlaceholderText(tr("x.ex_fisioterapeuta_professor_de_pilates_sec")), "Professor");
    await tocar(screen.getByText("Pilates"));
    await tocar(screen.getByText(tr("x.proximo")));
    await tocar(screen.getByText(tr("x.confirmar_e_cadastrar")));
    expect(alertas.vistos.some((a) => a.includes(tr(chave)))).toBe(true);
  });

  it("perfil inválido volta", async () => {
    await renderizar(<CollaboratorForm role="aluno" />);
    expect(navegacao.back).toHaveBeenCalled();
  });
});
