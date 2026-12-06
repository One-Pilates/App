/* Mocks globais dos testes: módulos nativos que não existem no Node. */
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("expo-localization", () => ({
  getLocales: jest.fn(() => [{ languageCode: "pt", languageTag: "pt-BR" }]),
}));
