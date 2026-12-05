import { triggerAlert } from "./alertManager";

import { tr } from "@/i18n";
// Feedback padronizado ao usuário (estilo OnePilates: branco e laranja).
export const notify = {
  success(message: string, title = tr("x.sucesso")) {
    triggerAlert({ title, message, type: "success" });
  },

  error(message: string, title = tr("x.erro")) {
    triggerAlert({ title, message, type: "error" });
  },

  warning(message: string, title = tr("x.atencao")) {
    triggerAlert({ title, message, type: "warning" });
  },

  info(message: string, title = tr("x.aviso")) {
    triggerAlert({ title, message, type: "info" });
  },
};
