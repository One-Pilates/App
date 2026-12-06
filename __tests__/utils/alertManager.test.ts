import { Alert } from "react-native";
import { dismissAlert, setAlertListener, setupGlobalAlertInterceptor, triggerAlert } from "@/utils/alertManager";

describe("alertManager", () => {
  afterEach(() => setAlertListener(null));

  it("sem listener usa o alerta nativo", () => {
    const nativo = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    triggerAlert({ title: "Oi", message: "m" });
    expect(nativo).toHaveBeenCalledWith("Oi", "m", undefined);
    nativo.mockRestore();
    dismissAlert();
  });

  it("com listener abre e fecha o modal", () => {
    const ouvinte = jest.fn();
    setAlertListener(ouvinte);
    triggerAlert({ title: "T" });
    dismissAlert();
    expect(ouvinte.mock.calls[0][0]).toMatchObject({ visible: true, title: "T" });
    expect(ouvinte.mock.calls[1][0]).toMatchObject({ visible: false });
  });

  it("interceptor escolhe o tipo pelo texto", () => {
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    setupGlobalAlertInterceptor();
    setupGlobalAlertInterceptor();
    const ouvinte = jest.fn();
    setAlertListener(ouvinte);
    const onPress = jest.fn();
    Alert.alert("Tem certeza?", "x", [{ text: "Sim", onPress }, { text: "Não" }]);
    Alert.alert("Erro", "");
    Alert.alert("", "Não foi possível salvar");
    Alert.alert("Salvo");
    Alert.alert("Olá", "tudo certo");
    const tipos = ouvinte.mock.calls.map((c) => c[0].type);
    expect(tipos).toEqual(["warning", "error", "error", "success", "info"]);
    ouvinte.mock.calls[0][0].buttons[0].onPress();
    expect(onPress).toHaveBeenCalled();
    expect(ouvinte.mock.calls[0][0].buttons[1].onPress).toBeUndefined();
  });
});
