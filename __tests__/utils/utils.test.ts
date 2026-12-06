import { Platform } from "react-native";
import * as u from "@/utils/utils";

describe("máscaras", () => {
  it("formata telefone em cada tamanho", () => {
    expect(u.formatarTelefone(null)).toBe("");
    expect(u.formatarTelefone("abc")).toBe("");
    expect(u.formatarTelefone("11")).toBe("(11");
    expect(u.formatarTelefone("119876")).toBe("(11) 9876");
    expect(u.formatarTelefone("1198765432")).toBe("(11) 9876-5432");
    expect(u.formatarTelefone("11987654321")).toBe("(11) 98765-4321");
  });
  it("formata CEP e CPF", () => {
    expect(u.formatarCep(undefined)).toBe("");
    expect(u.formatarCep("0131")).toBe("0131");
    expect(u.formatarCep("01310-100x")).toBe("01310-100");
    expect(u.formatarCpf("12345678901")).toBe("123.456.789-01");
    expect(u.formatarCpf(null)).toBe("");
    expect(u.somenteDigitos("a1b2")).toBe("12");
    expect(u.somenteDigitos(undefined)).toBe("");
  });
});

describe("validações", () => {
  it("valida e-mail sem regex", () => {
    expect(u.validarEmail("a@b.com")).toBe(true);
    expect(u.validarEmail("")).toBe(false);
    expect(u.validarEmail("a@@b.com")).toBe(false);
    expect(u.validarEmail("a b@c.com")).toBe(false);
    expect(u.validarEmail("a@bcom")).toBe(false);
    expect(u.validarEmail("a@b.")).toBe(false);
    expect(u.validarEmail("@b.com")).toBe(false);
  });
  it("valida CPF", () => {
    expect(u.validarCpf("529.982.247-25")).toBe(true);
    expect(u.validarCpf("11111111111")).toBe(false);
    expect(u.validarCpf("123")).toBe(false);
    expect(u.validarCpf("52998224715")).toBe(false);
    expect(u.validarCpf("52998224724")).toBe(false);
    expect(u.validarCpf(null)).toBe(false);
  });
});

describe("datas", () => {
  it("converte entre Date e ISO sem fuso", () => {
    expect(u.dataParaIso(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(u.isoParaData("2026-12-05").getDate()).toBe(5);
    expect(u.isoParaData(null)).toBeInstanceOf(Date);
    expect(u.isoParaData("x")).toBeInstanceOf(Date);
    const d = u.dataHoraParaData("2026-12-05T09:30:00");
    expect([d.getHours(), d.getMinutes()]).toEqual([9, 30]);
    expect(u.dataHoraParaData("2026-12-05").getHours()).toBe(0);
    expect(u.dataHoraParaData(undefined)).toBeInstanceOf(Date);
    expect(u.dataHoraParaData("xx")).toBeInstanceOf(Date);
  });
  it("extrai partes e soma horas", () => {
    expect(u.horaDeDataHora("2026-12-05T09:30:00")).toBe("09:30");
    expect(u.horaDeDataHora(null)).toBe("");
    expect(u.diaDeDataHora("2026-12-05T09:30:00")).toBe("2026-12-05");
    expect(u.diaDeDataHora(undefined)).toBe("");
    expect(u.somarHoras("23:15", 2)).toBe("01:15");
    expect(u.somarHoras("08", 1)).toBe("09:00");
  });
  it("calcula semana e dias", () => {
    expect(u.diaSemanaApi(new Date(2026, 11, 6))).toBe("DOMINGO");
    expect(u.ehFimDeSemana(new Date(2026, 11, 5))).toBe(true);
    expect(u.ehFimDeSemana(new Date(2026, 11, 7))).toBe(false);
    expect(u.inicioDaSemana(new Date(2026, 11, 6)).getDate()).toBe(30);
    expect(u.inicioDaSemana(new Date(2026, 11, 9)).getDate()).toBe(7);
    expect(u.adicionarDias(new Date(2026, 11, 30), 3).getMonth()).toBe(0);
  });
  it("formata datas no idioma", () => {
    expect(u.formatarDataBr("2026-12-05T10:00")).toBe("05/12/2026");
    expect(u.formatarDataBr("2026")).toBe("2026");
    expect(u.formatarDataBr(null)).toBe("");
    expect(u.formatarDataExtensa(null)).toBe("");
    expect(u.formatarDataExtensa("2026-12-05")).toContain("05");
    expect(u.nomeMes(new Date(2026, 11, 5)).toLowerCase()).toContain("dez");
    expect(u.nomeDiaSemanaCurto(new Date(2026, 11, 5))).toMatch(/^S/);
  });
  it("lista horários do estúdio", () => {
    const h = u.horariosDisponiveis();
    expect(h[0]).toBe("07:00");
    expect(h).toHaveLength(u.HORA_FIM - u.HORA_INICIO);
  });
});

describe("estados e cores", () => {
  it("devolve o nome do estado", () => {
    expect(u.getEstadoNome("sp")).toBe("São Paulo");
    expect(u.getEstadoNome("xx")).toBe("");
    expect(u.getEstadoNome(null)).toBe("");
  });
  it("devolve a cor da especialidade", () => {
    expect(u.getColorForEspecialidade("Pilates").backgroundColor).toBe("#ff6600");
    expect(u.getColorForEspecialidade("Nova").backgroundColor).toBe("#3788d8");
    expect(u.getColorForEspecialidade().textColor).toBe("#fff");
  });
});

describe("anexarArquivo", () => {
  const arquivo = { uri: "file://a.pdf", name: "a.pdf", type: "application/pdf" };
  const os = Platform.OS;
  afterEach(() => {
    Platform.OS = os;
  });
  it("no celular anexa o objeto", async () => {
    Platform.OS = "android";
    const fd = { append: jest.fn() } as unknown as FormData;
    await u.anexarArquivo(fd, "arquivo", arquivo);
    expect(fd.append).toHaveBeenCalledWith("arquivo", arquivo);
  });
  it("na web baixa o Blob", async () => {
    Platform.OS = "web";
    const blob = { tipo: "blob" };
    globalThis.fetch = jest.fn().mockResolvedValue({ blob: () => Promise.resolve(blob) }) as any;
    const fd = { append: jest.fn() } as unknown as FormData;
    await u.anexarArquivo(fd, "arquivo", arquivo);
    expect(fd.append).toHaveBeenCalledWith("arquivo", blob, "a.pdf");
  });
});
