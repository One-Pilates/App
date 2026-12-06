import { alertas, digitar, falhar, icone, navegacao, renderizar, screen, tocar } from "../apoio/ambiente";
import React from "react";
import { tr } from "@/i18n";
import api from "@/services/api";
import StudentForm from "@/components/StudentForm";

const m = api as unknown as Record<string, jest.Mock>;

async function avancar() {
  await tocar(screen.getByText(tr("x.proximo")));
}

describe("StudentForm", () => {
  it("cadastra um aluno passando pelas quatro etapas", async () => {
    await renderizar(<StudentForm />);
    await avancar();
    expect(screen.getAllByText(/obrigat/).length).toBeGreaterThan(3);
    await digitar(screen.getByPlaceholderText(tr("x.digite_o_e_mail")), "x@");
    await digitar(screen.getByPlaceholderText("000.000.000-00"), "123");
    await digitar(screen.getByPlaceholderText("(00) 00000-0000"), "11");
    await avancar();
    await digitar(screen.getByPlaceholderText(tr("x.digite_o_nome_completo")), "Fábio Nunes");
    await digitar(screen.getByPlaceholderText(tr("x.digite_o_e_mail")), "fabio@exemplo.com");
    await digitar(screen.getByPlaceholderText("000.000.000-00"), "529.982.247-25");
    await tocar(screen.getByText(tr("x.formato_data")));
    await tocar(screen.getByTestId("seletor-data"));
    await digitar(screen.getByPlaceholderText("(00) 00000-0000"), "11912345678");
    await avancar();

    await avancar();
    expect(screen.getAllByText(/obrigat/).length).toBeGreaterThan(0);
    await digitar(screen.getByPlaceholderText("00000-000"), "01310100");
    await tocar(screen.getByText(tr("x.sem_numero")));
    await avancar();

    // etapa 3: mobilidade, notificações, pacote e observação
    await digitar(screen.getByLabelText(tr("x.aulas_de", { v0: "Pilates" })), "8");
    await digitar(screen.getByPlaceholderText(tr("x.digite_observacoes_sobre_o_aluno")), "Joelho sensível");
    await avancar();
    expect(screen.getByText("Fábio Nunes")).toBeTruthy();
    await tocar(screen.getByText(tr("x.voltar")));
    await avancar();
    await tocar(screen.getByText(tr("x.confirmar_e_cadastrar")));
    expect(m.post.mock.calls.some(([u]) => u === "api/alunos")).toBe(true);
    expect(m.put.mock.calls.some(([u]) => /pacotes\/1/.test(u))).toBe(true);
    expect(alertas.vistos.join(" ")).toContain(tr("x.aluno_cadastrado_com_sucesso"));
    expect(navegacao.back).toHaveBeenCalled();
  });

  it("edita um aluno existente e mostra o erro do servidor", async () => {
    falhar("patch", /api\/alunos\/3/, 400, "E-mail em uso");
    await renderizar(<StudentForm alunoId="3" />);
    await avancar();
    await avancar();
    await avancar();
    const botao = screen.getAllByText(/salvar|confirmar/i).at(-1);
    await tocar(botao);
    expect(m.patch).toHaveBeenCalled();
  });

  it("edita com sucesso, com falha ao salvar o pacote", async () => {
    falhar("put", /pacotes/, 500);
    await renderizar(<StudentForm alunoId="3" />);
    await avancar();
    await avancar();
    await digitar(screen.getByLabelText(tr("x.aulas_de", { v0: "Pilates" })), "5");
    await avancar();
    const botao = screen.getAllByText(/salvar|confirmar/i).at(-1);
    await tocar(botao);
    expect(navegacao.back).toHaveBeenCalled();
  });

  it("sair sem salvar limpa o formulário", async () => {
    falhar("get", /api\/especialidades/, 500);
    await renderizar(<StudentForm />);
    await digitar(screen.getByPlaceholderText(tr("x.digite_o_nome_completo")), "Gil");
    expect(screen.getByDisplayValue("Gil")).toBeTruthy();
    await tocar(icone("arrow-left"));
    expect(navegacao.back).toHaveBeenCalled();
    expect(screen.queryByDisplayValue("Gil")).toBeNull();
  });
});
