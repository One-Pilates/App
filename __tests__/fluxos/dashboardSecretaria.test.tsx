import { esperar, falhar, logarComo, renderizar, responder, screen, tocar } from "../apoio/ambiente";
import React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { tr } from "@/i18n";
import api from "@/services/api";
import DashboardScreen from "../../app/(secretary)/dashboard";
import { agruparOutros } from "@/components/dashboard/TendenciasCharts";

const m = api as unknown as Record<string, jest.Mock>;
const chamadas = (metodo: string, padrao: RegExp) => m[metodo].mock.calls.filter(([u]) => padrao.test(u));

beforeEach(() => {
  Object.values(m).forEach((f) => (f as any)?.mockClear?.());
  logarComo("SECRETARIA", { nome: "Eva Rocha" });
});

/** Simula o layout das áreas dos gráficos, que só desenham depois de saber a largura. */
async function medirGraficos() {
  const visitar = (no: any, achados: any[]) => {
    if (!no || typeof no !== "object") return achados;
    if (typeof no.props?.onLayout === "function") achados.push(no);
    for (const filho of no.children ?? []) visitar(filho, achados);
    return achados;
  };
  for (const no of visitar(screen.container, [])) {
    await act(async () => {
      fireEvent(no, "layout", { persist: () => undefined, nativeEvent: { layout: { width: 320, height: 200, x: 0, y: 0 } } });
    });
  }
  await esperar();
}

describe("agruparOutros", () => {
  it("mantém as 4 maiores e soma o resto em Outros", () => {
    const fatias = [1, 9, 3, 7, 5, 2].map((q, i) => ({ especialidade: `E${i}`, quantidade: q, percentual: q * 1.5 }));
    const grupos = agruparOutros(fatias as any);
    expect(grupos).toHaveLength(5);
    expect(grupos.map((g) => g.quantidade)).toEqual([9, 7, 5, 3, 3]);
    expect(grupos[4].percentual).toBe(4.5);
    expect(agruparOutros(fatias.slice(0, 5) as any)).toHaveLength(5);
  });
});

describe("Dashboard da secretaria", () => {
  it("mostra as métricas, os gráficos e troca o período", async () => {
    await renderizar(<DashboardScreen />);
    await medirGraficos();
    expect(screen.getByText(/Eva/)).toBeTruthy();
    expect(screen.getByText(tr("x.frequencia_por_dia_da_semana"))).toBeTruthy();
    expect(screen.getAllByText(/Pilates/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(tr("x.outros")).length).toBeGreaterThan(0);

    await tocar(screen.getByText("7 dias"));
    await medirGraficos();
    expect(chamadas("get", /dashboard\/tendencias/).some(([, c]) => c?.params?.dias === 7)).toBe(true);
  });

  it("filtra a linha do tempo por professor e volta para todos", async () => {
    await renderizar(<DashboardScreen />);
    await medirGraficos();
    const antes = screen.queryAllByText("Bia Costa");
    await tocar(screen.getAllByText(tr("x.todos_os_professores")).at(-1));
    await screen.findByText(tr("x.escolher_professor"));
    const novo = () => screen.queryAllByText("Bia Costa").find((n) => !antes.includes(n));
    await waitFor(() => expect(novo()).toBeTruthy());
    await tocar(novo());
    await medirGraficos();
    expect(chamadas("get", /dashboard\/tendencias/).some(([, c]) => c?.params?.professorId === 2)).toBe(true);
    await tocar(screen.getByLabelText(tr("x.ver_todos_os_professores")));
  });

  it("abre o dashboard de um professor, de um aluno e a base de evidências", async () => {
    await renderizar(<DashboardScreen />);

    await tocar(screen.getByText(tr("x.professor")));
    await tocar(await screen.findByText("Bia Costa"));
    await medirGraficos();
    expect(screen.getByText(tr("x.somente_leitura"), { exact: false })).toBeTruthy();

    await tocar(screen.getByText(tr("x.aluno")));
    await tocar(await screen.findByText("Carlos Lima"));
    expect(chamadas("get", /dashboard\/aluno\/3/).length).toBeGreaterThan(0);
    await tocar(screen.getByText(tr("x.voltar_a_visao_geral")));

    await tocar(screen.getByText(tr("x.evidencias")));
    expect(await screen.findByText(tr("x.estudos_disponiveis"))).toBeTruthy();
    await tocar(screen.getByText(tr("x.por_ano_de_conclusao")));
    expect(screen.getByText(tr("x.estudos_por_ano_de_conclusao"))).toBeTruthy();
    await tocar(screen.getByText(tr("x.por_grupo")));
  });

  it("mostra o aviso de erro e a base de evidências vazia", async () => {
    falhar("get", /dashboard\/geral/, 500);
    falhar("get", /dashboard\/tendencias/, 500);
    await renderizar(<DashboardScreen />);
    await medirGraficos();
    expect(screen.getByText(tr("x.nao_foi_possivel_carregar_os_dados_3"))).toBeTruthy();

    responder("get", /dashboard\/etl/, { kpis: { estudos: 0 } });
    await tocar(screen.getByText(tr("x.evidencias")));
    expect(await screen.findByText(tr("x.a_base_de_evidencias_ainda_nao"))).toBeTruthy();
  });
});
