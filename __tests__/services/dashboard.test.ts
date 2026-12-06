jest.mock("@/services/api", () => {
  const api = { get: jest.fn() };
  return { __esModule: true, default: api, api };
});

import { AxiosError, AxiosHeaders } from "axios";
import api from "@/services/api";
import { mudarIdioma } from "@/i18n";
import * as d from "@/services/dashboard";

const get = (api as any).get as jest.Mock;

function erroAxios(status?: number, data?: unknown) {
  const e = new AxiosError("falha");
  if (status) e.response = { status, data, statusText: "", headers: {}, config: { headers: new AxiosHeaders() } };
  return e;
}

describe("dias da semana", () => {
  afterEach(() => mudarIdioma("pt"));
  it("traduz nomes em pt e en", async () => {
    expect(d.weekdayToShort("Terça-feira")).toBe("Ter");
    expect(d.weekdayToShort("nada")).toBeUndefined();
    expect(d.weekdayToLongPt("monday")).toBe("Segunda-feira");
    expect(d.weekdayToLongPt(null)).toBe("");
    expect(d.rotulosDiasCurtos()).toHaveLength(7);
    expect(d.DASHBOARD_PERIODS.map((p) => p.label)).toHaveLength(3);
    await mudarIdioma("en");
    expect(d.weekdayToLongPt("segunda")).toBe("Monday");
  });
  it("soma a série semanal", () => {
    expect(
      d.weeklySeries([
        { diaSemana: "SEGUNDA", totalAgendamentos: "2" },
        { diaSemana: "segunda-feira", totalAgendamentos: 3 },
        { diaSemana: "Sábado", totalAgendamentos: "x" },
      ]),
    ).toEqual([0, 5, 0, 0, 0, 0, 0]);
  });
});

describe("mensagens de erro", () => {
  it("usa o status e a mensagem do backend", () => {
    const sem = d.dashboardErrorMessage(erroAxios(), "f");
    const textos = [401, 403, 404].map((s) => d.dashboardErrorMessage(erroAxios(s), "f"));
    expect(new Set([sem, ...textos]).size).toBe(4);
    expect(d.dashboardErrorMessage(erroAxios(500, "quebrou"), "f")).toBe("quebrou");
    expect(d.dashboardErrorMessage(erroAxios(500, { erro: "e" }), "f")).toBe("e");
    expect(d.dashboardErrorMessage(erroAxios(500, {}), "f")).toBe("f");
    expect(d.dashboardErrorMessage(new Error("x"), "f")).toBe("f");
  });
});

describe("mapeamento", () => {
  it("professor com e sem dados", () => {
    const v = d.mapTeacherDashboard({
      kpisProfessorDTO: { qtdTotalSessoesRealizadas: 10, diaSemanaComMaiorAtendimento: "QUARTA" },
      agendamentosPorDiasDTO: [{ diaSemana: "QUARTA", totalAgendamentos: 4 }],
      aulasPorEspecialidadesDTO: [
        { especialidade: "A", percentualAulas: 10 },
        { especialidade: "B", percentualAulas: 50 },
        { percentualAulas: 20 },
        { especialidade: "D", percentualAulas: 5 },
      ],
    });
    expect(v.top.map((t) => t.name)).toEqual(["B", "-", "A"]);
    expect(v.kpis).toMatchObject({ sessoes: "10", alunos: "0", diaMaior: "Quarta-feira", especialidade: "-" });
    const vazio = d.mapTeacherDashboard({ kpisProfessorDTO: { diaSemanaComMaiorAtendimento: "Feriado" } });
    expect(vazio.hasData).toBe(true);
    expect(vazio.kpis.diaMaior).toBe("Feriado");
    expect(d.mapTeacherDashboard({}).hasData).toBe(false);
  });
  it("secretaria com e sem dados", () => {
    expect(d.mapSecretaryDashboard({}).hasData).toBe(false);
    const v = d.mapSecretaryDashboard({
      agendamentosPorDias: [
        { diaSemana: "SEGUNDA", totalAgendamentos: 1 },
        { diaSemana: "SEXTA", totalAgendamentos: 6 },
      ],
      qtdSessoesPorProfessor: [
        { nomeProfessor: "Ana", totalAgendamentosPorProfessor: 1 },
        { nomeProfessor: "Bia", totalAgendamentosPorProfessor: 3 },
      ],
      qtdDeAlunosAtendidos: "7",
    });
    expect(v.kpis).toEqual({ sessoes: "4", alunos: "7", diaMaior: "Sexta-feira", professorMaior: "Bia" });
    expect(v.pie[0].percent).toBe(75);
    const soAlunos = d.mapSecretaryDashboard({ qtdDeAlunosAtendidos: 2, qtdSessoesPorProfessor: [{ totalAgendamentosPorProfessor: 0 }] });
    expect(soAlunos.kpis).toMatchObject({ sessoes: "", diaMaior: "", professorMaior: "" });
    expect(soAlunos.pie[0].percent).toBe(0);
  });
});

describe("chamadas", () => {
  beforeEach(() => get.mockReset());
  it("busca os dashboards", async () => {
    get.mockResolvedValue({ data: { x: 1 } });
    await d.getTeacherDashboard(3, 0);
    expect(get.mock.calls[0][0]).toBe("api/dashboard/professor/3");
    expect(get.mock.calls[0][1].params.dias).toBe(30);
    await d.getSecretaryDashboard(7);
    await d.getAlunoDashboard(1, "a", "b");
    expect(get).toHaveBeenCalledTimes(3);
  });
  it("completa ETL e tendências vazias", async () => {
    get.mockResolvedValue({ data: null });
    await expect(d.getEtlDashboard()).resolves.toEqual({ kpis: null, grupos: [], anos: [] });
    const t = await d.getTendencias(30, 2);
    expect(t.porEspecialidade).toEqual([]);
    expect(get.mock.calls[1][1].params).toEqual({ dias: 30, professorId: 2 });
    await d.getTendencias(30);
    expect(get.mock.calls[2][1].params).toEqual({ dias: 30 });
  });
});
