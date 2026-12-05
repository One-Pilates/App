import { tr } from "@/i18n";
import api from "./api";

/** Créditos de aula numa modalidade. O crédito só vale para a própria modalidade. */
export interface CreditoModalidade {
  especialidadeId: number;
  especialidade: string;
  /** Saldo do pacote; negativo = aulas além do pacote. */
  restantes: number;
  /** Créditos gastos em aulas que já aconteceram. */
  utilizados: number;
  /** Créditos reservados em aulas futuras. */
  agendados: number;
}

export const creditosApi = {
  /** Portal do aluno: só as modalidades com saldo ou uso. */
  meus: () => api.get<CreditoModalidade[]>("api/aluno/creditos").then((r) => r.data ?? []),

  /** Admin e secretária: todas as modalidades, para poder editar qualquer uma. */
  doAluno: (alunoId: number) =>
    api.get<CreditoModalidade[]>(`api/alunos/${alunoId}/creditos`).then((r) => r.data ?? []),

  /** Define o saldo de créditos de uma modalidade (zero ou mais). */
  definirSaldo: (alunoId: number, especialidadeId: number, aulas: number) =>
    api.put(`api/alunos/${alunoId}/pacotes/${especialidadeId}`, { aulas }).then((r) => r.data),
};

export function textoCreditos(n: number) {
  const abs = Math.abs(n);
  return `${abs} ${abs === 1 ? tr("x.credito_um") : tr("x.creditos_varios")}`;
}
