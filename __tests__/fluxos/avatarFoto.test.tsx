import { alertas, galeria, renderizar, screen, tocar } from "../apoio/ambiente";
import React from "react";
import { Platform } from "react-native";
import i18n from "@/i18n";
import AvatarFoto from "@/components/AvatarFoto";

const t = (k: string, v: Record<string, unknown> = {}) => String(i18n.t(k, v));
const osOriginal = Platform.OS;

afterEach(() => {
  (Platform as any).OS = osOriginal;
});

async function abrir(props: Partial<React.ComponentProps<typeof AvatarFoto>> = {}) {
  const enviar = jest.fn(() => Promise.resolve("alunos/3/foto.jpg"));
  const remover = jest.fn(() => Promise.resolve());
  const onAlterada = jest.fn();
  await renderizar(<AvatarFoto nome="Carlos Lima" enviar={enviar} remover={remover} onAlterada={onAlterada} {...props} />);
  return { enviar, remover, onAlterada };
}

describe("AvatarFoto", () => {
  it("sem foto mostra as iniciais e só exibe, sem botão, quando não pode trocar", async () => {
    await renderizar(<AvatarFoto nome="Carlos Lima" />);
    expect(screen.getByText("CL")).toBeTruthy();
    expect(screen.queryByLabelText(t("foto.trocar"))).toBeNull();
  });

  it("tira uma foto com a câmera e envia", async () => {
    const { enviar, onAlterada } = await abrir();
    alertas.escolher = t("foto.tirar");
    await tocar(screen.getByLabelText(t("foto.trocar")));
    expect(enviar).toHaveBeenCalledWith(expect.any(FormData));
    expect(onAlterada).toHaveBeenCalledWith("alunos/3/foto.jpg");
  });

  it("escolhe da galeria, recusa foto grande e trata erro no envio", async () => {
    const enviar = jest.fn().mockRejectedValueOnce({ response: { data: { erro: "Formato inválido" } } });
    const { onAlterada } = await abrir({ enviar });
    alertas.escolher = t("foto.galeria");
    await tocar(screen.getByLabelText(t("foto.trocar")));
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(onAlterada).not.toHaveBeenCalled();

    galeria.resultado = { canceled: false, assets: [{ uri: "file://grande.jpg", fileSize: 20 * 1024 * 1024 }] };
    await tocar(screen.getByLabelText(t("foto.trocar")));
    expect(enviar).toHaveBeenCalledTimes(1);

    galeria.resultado = { canceled: true, assets: [] };
    await tocar(screen.getByLabelText(t("foto.trocar")));
    expect(enviar).toHaveBeenCalledTimes(1);
    galeria.resultado = { canceled: false, assets: [{ uri: "file://foto.jpg", fileSize: 2000, mimeType: "image/jpeg", fileName: "foto.jpg" }] };
  });

  it("com foto mostra a imagem e permite remover, inclusive com erro", async () => {
    const remover = jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("falhou"));
    const { onAlterada } = await abrir({ foto: "alunos/3/foto.jpg", remover });
    expect(screen.getByLabelText(t("foto.de", { nome: "Carlos Lima" }))).toBeTruthy();

    await tocar(screen.getByLabelText(t("foto.trocar")));
    expect(remover).toHaveBeenCalledTimes(1);
    expect(onAlterada).toHaveBeenCalledWith(null);

    await tocar(screen.getByLabelText(t("foto.trocar")));
    expect(remover).toHaveBeenCalledTimes(2);
    expect(onAlterada).toHaveBeenCalledTimes(1);
  });

  it("no navegador abre direto a escolha de arquivo, ou o menu quando há foto", async () => {
    (Platform as any).OS = "web";
    const { enviar } = await abrir();
    await tocar(screen.getByLabelText(t("foto.trocar")));
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(alertas.vistos.some((a) => a.startsWith(t("foto.titulo")))).toBe(false);

    const segundo = await abrir({ foto: "alunos/3/foto.jpg" });
    alertas.escolher = t("foto.arquivo");
    await tocar(screen.getAllByLabelText(t("foto.trocar")).at(-1));
    expect(segundo.enviar).toHaveBeenCalledTimes(1);
  });
});
