import AsyncStorage from "@react-native-async-storage/async-storage";
import * as loc from "expo-localization";
import i18n, { carregarIdioma, formatarData, formatarNumero, idiomaAtual, localeAtual, mudarIdioma, tr } from "@/i18n";

describe("i18n", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await AsyncStorage.clear();
    await i18n.changeLanguage("pt");
  });

  it("começa em português e formata", () => {
    expect(idiomaAtual()).toBe("pt");
    expect(localeAtual()).toBe("pt-BR");
    expect(formatarNumero(1234.5)).toBe("1.234,5");
    expect(formatarData(new Date(2026, 11, 5), { month: "2-digit" })).toBe("12");
    expect(tr("comum.hoje").length).toBeGreaterThan(0);
  });

  it("muda e salva o idioma", async () => {
    await mudarIdioma("es");
    expect(idiomaAtual()).toBe("es");
    expect(await AsyncStorage.getItem("@onepilates_idioma")).toBe("es");
    jest.spyOn(AsyncStorage, "setItem").mockRejectedValueOnce(new Error("x"));
    await mudarIdioma("en");
    expect(localeAtual()).toBe("en-US");
  });

  it("carrega o idioma salvo ou o do aparelho", async () => {
    await AsyncStorage.setItem("@onepilates_idioma", "en");
    await carregarIdioma();
    expect(idiomaAtual()).toBe("en");
    await AsyncStorage.clear();
    (loc.getLocales as jest.Mock).mockReturnValueOnce([{ languageCode: "es" }]);
    await carregarIdioma();
    expect(idiomaAtual()).toBe("es");
    (loc.getLocales as jest.Mock).mockImplementationOnce(() => {
      throw new Error("x");
    });
    jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("x"));
    await carregarIdioma();
    expect(idiomaAtual()).toBe("pt");
    await i18n.changeLanguage("fr");
    expect(idiomaAtual()).toBe("pt");
  });
});
