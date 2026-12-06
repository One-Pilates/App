import * as s from "@/utils/studentUtils";
import type { AulaAluno } from "@/services/aluno";

const agora = new Date(2026, 11, 5, 8, 0, 0);
const aula = (p: Partial<AulaAluno>): AulaAluno =>
  ({
    agendamentoId: 1,
    dataHora: "2026-12-05T10:00:00",
    especialidade: "Pilates",
    situacao: "AGENDADA",
    presencaConfirmada: false,
    ...p,
  }) as AulaAluno;

describe("formatação", () => {
  it("formata horas e datas", () => {
    expect(s.formatarHora("2026-12-05T09:05:00")).toBe("09:05");
    expect(s.formatarHoraCurta(new Date(2026, 0, 1, 9, 0))).toBe("09h00");
    expect(s.formatarDataLonga("2026-12-05T09:05:00")).toContain("2026");
    expect(s.formatarDiaCurto("2026-12-05T09:05:00")).not.toContain(".");
    expect(s.nomeDiaSemana("2026-12-05T09:05:00").length).toBeGreaterThan(3);
    expect(s.paraISODate(agora)).toBe("2026-12-05");
    expect(s.isoParaBr("2026-12-05")).toBe("05/12/2026");
    expect(s.isoParaBr("x")).toBe("x");
    expect(s.somarDias(agora, 1).getDate()).toBe(6);
    expect(s.inicioDoDia(agora).getHours()).toBe(0);
    expect(s.orientacaoPadrao().length).toBeGreaterThan(0);
  });
  it("monta rótulos de dia", () => {
    expect(s.rotuloDia(agora, agora)).toBe(s.rotuloDia(new Date(2026, 11, 5, 20), agora));
    expect(s.rotuloDia(s.somarDias(agora, 1), agora)).not.toBe(s.rotuloDia(agora, agora));
    expect(s.rotuloDia(s.somarDias(agora, 5), agora)).toMatch(/^[A-ZÀ-Ú]/);
    expect(s.diaEmFrase(agora, agora)).not.toBe(s.diaEmFrase(s.somarDias(agora, 1), agora));
    expect(s.diaEmFrase(s.somarDias(agora, 4), agora)).toBe(s.nomeDiaSemana(s.somarDias(agora, 4)));
  });
  it("tira iniciais e primeiro nome", () => {
    expect(s.iniciais("ana maria souza")).toBe("AS");
    expect(s.iniciais("ana")).toBe("A");
    expect(s.iniciais("  ")).toBe("?");
    expect(s.iniciais(null)).toBe("?");
    expect(s.primeiroNome(" Ana Souza")).toBe("Ana");
    expect(s.primeiroNome(undefined)).toBe("");
  });
});

describe("aulas", () => {
  it("agrupa por dia mantendo a ordem", () => {
    const grupos = s.agruparPorDia(
      [aula({ agendamentoId: 1 }), aula({ agendamentoId: 2 }), aula({ agendamentoId: 3, dataHora: "2026-12-07T10:00:00" })],
      agora,
    );
    expect(grupos.map((g) => g.aulas.length)).toEqual([2, 1]);
  });
  it("define selo e textos de cancelamento", () => {
    expect(s.situacaoDaAula(aula({ situacao: "CANCELADA" })).tom).toBe("vermelho");
    expect(s.situacaoDaAula(aula({ situacao: "REALIZADA" })).tom).toBe("cinza");
    expect(s.situacaoDaAula(aula({ presencaConfirmada: true })).tom).toBe("verde");
    expect(s.situacaoDaAula(aula({})).tom).toBe("laranja");
    const textos = new Set([
      s.descricaoCancelamento(aula({ aulaDevolvida: true })),
      s.descricaoCancelamento(aula({ foraDoPrazo: true })),
      s.descricaoCancelamento(aula({})),
    ]);
    expect(textos.size).toBe(3);
    expect(s.avisoDeCancelamento(aula({ cancelamentoSemPerda: true }))).not.toBe(s.avisoDeCancelamento(aula({})));
  });
  it("descreve saldo e tempo relativo", () => {
    expect(s.textoSaldo(1)).not.toBe(s.textoSaldo(2));
    expect(s.textoSaldo(-2)).not.toBe(s.textoSaldo(2));
    const textos = [0, 5, 120, 60 * 30, 60 * 24 * 3].map((min) =>
      s.tempoRelativo(new Date(agora.getTime() - min * 60000), agora),
    );
    expect(new Set(textos).size).toBe(5);
  });
});

describe("derivarNotificacoes", () => {
  it("sem dados não gera nada", () => {
    expect(s.derivarNotificacoes({})).toEqual([]);
  });
  it("gera lembrete, confirmada, cancelamento e pacote em ordem", () => {
    const itens = s.derivarNotificacoes({
      agora,
      aulas: [
        aula({ agendamentoId: 1, dataHora: "2026-12-05T08:30:00" }),
        aula({ agendamentoId: 2, dataHora: "2026-12-05T12:00:00" }),
        aula({ agendamentoId: 3, dataHora: "2026-12-06T12:00:00" }),
        aula({ agendamentoId: 4, dataHora: "2026-12-09T12:00:00", presencaConfirmada: true }),
        aula({ agendamentoId: 5, dataHora: "2026-12-06T09:00:00", presencaConfirmada: true }),
        aula({ agendamentoId: 6, situacao: "CANCELADA", canceladoEm: "2026-12-04T08:00:00" }),
        aula({ agendamentoId: 7, situacao: "CANCELADA", canceladoEm: "2026-10-01T08:00:00" }),
        aula({ agendamentoId: 8, dataHora: "2026-12-20T12:00:00" }),
      ],
      pacotes: [
        { especialidadeId: 1, especialidade: "Pilates", saldo: -1 },
        { especialidadeId: 2, especialidade: "RPG", saldo: 2 },
        { especialidadeId: 3, especialidade: "Yoga", saldo: 8 },
      ] as any,
    });
    expect(itens.map((i) => i.tipo)).toEqual([
      "lembrete",
      "lembrete",
      "lembrete",
      "pacote",
      "pacote",
      "confirmada",
      "confirmada",
      "cancelamento",
    ]);
    expect(itens[0].id).toBe("lembrete-1");
  });
});
