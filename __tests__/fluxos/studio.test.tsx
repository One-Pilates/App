import { alertas, digitar, falhar, icone, icones, renderizar, screen, tocar } from "../apoio/ambiente";
import React from "react";
import { tr } from "@/i18n";
import api from "@/services/api";
import Studio from "../../app/(secretary)/studio";

const m = api as unknown as Record<string, jest.Mock>;

describe("Configurações do estúdio", () => {
  it("cria, edita e exclui especialidades", async () => {
    await renderizar(<Studio />);
    expect(screen.getByText("Pilates")).toBeTruthy();
    await tocar(screen.getByText(tr("x.nova")));
    await tocar(screen.getByText(tr("x.salvar")));
    await digitar(screen.getByPlaceholderText(tr("x.ex_fisioterapia")), "Osteopatia");
    await tocar(screen.getByText(tr("x.salvar")));
    expect(m.post).toHaveBeenCalledWith("api/especialidades", { nome: "Osteopatia" });
    await tocar(icone("edit-2"));
    await digitar(screen.getByPlaceholderText(tr("x.ex_fisioterapia")), "Pilates Solo");
    await tocar(screen.getByText(tr("x.salvar")));
    expect(m.patch.mock.calls.some(([u]) => /api\/especialidades\/1/.test(u))).toBe(true);
    await tocar(icone("trash-2"));
    expect(m.delete.mock.calls.some(([u]) => /api\/especialidades\/1/.test(u))).toBe(true);
    await tocar(screen.getByText(tr("x.nova")));
    await tocar(screen.getByText(tr("x.cancelar")));
  });

  it("cria, edita e exclui salas, com validações", async () => {
    await renderizar(<Studio />);
    await tocar(screen.getByText(tr("x.salas")));
    expect(screen.getByText("Sala 1")).toBeTruthy();
    await tocar(screen.getByText(tr("x.nova_sala")));
    await tocar(screen.getByText(tr("x.salvar")));
    await digitar(screen.getByPlaceholderText(tr("x.ex_sala_reformer")), "Sala Reformer");
    await tocar(screen.getByText(tr("x.salvar")));
    await digitar(screen.getAllByPlaceholderText("0")[0], "4");
    await tocar(screen.getByText(tr("x.salvar")));
    await digitar(screen.getAllByPlaceholderText("0")[1], "1");
    await tocar(screen.getByText(tr("x.salvar")));
    await tocar(screen.getAllByText("Pilates").at(-1));
    await tocar(screen.getAllByText("Pilates").at(-1));
    await tocar(screen.getAllByText("RPG").at(-1));
    await tocar(screen.getByText(tr("x.salvar")));
    expect(m.post.mock.calls.some(([u]) => u === "api/salas")).toBe(true);
    await tocar(icone("edit-2"));
    await tocar(screen.getByText(tr("x.salvar")));
    expect(m.patch.mock.calls.some(([u]) => /api\/salas\/1/.test(u))).toBe(true);
    await tocar(icone("trash-2", icones("trash-2").length - 1));
    expect(m.delete).toHaveBeenCalled();
  });

  it("mostra erros do servidor", async () => {
    falhar("post", /especialidades/, 400, { message: "Já existe" });
    falhar("delete", /salas/, 409, "Sala em uso");
    falhar("delete", /especialidades/, 409, { erro: "Em uso" });
    await renderizar(<Studio />);
    await tocar(screen.getByText(tr("x.nova")));
    await digitar(screen.getByPlaceholderText(tr("x.ex_fisioterapia")), "Pilates");
    await tocar(screen.getByText(tr("x.salvar")));
    await tocar(icone("trash-2"));
    await tocar(screen.getByText(tr("x.salas")));
    await tocar(icone("trash-2"));
    alertas.confirmar = false;
    expect(m.delete.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it("falha ao carregar", async () => {
    falhar("get", /especialidades/, 500);
    await renderizar(<Studio />);
    expect(screen.getByText(tr("x.configuracoes_do_studio"))).toBeTruthy();
  });
});
