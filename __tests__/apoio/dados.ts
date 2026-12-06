/** Dados de exemplo da API falsa, com datas relativas a hoje (a agenda mostra a semana atual). */

const dois = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
function diaUtil(deslocamento: number) {
  const d = new Date();
  d.setDate(d.getDate() + deslocamento);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}
function segundaDaSemana() {
  const d = new Date();
  const dia = d.getDay();
  // como o app: no fim de semana a agenda já mostra a semana seguinte
  d.setDate(d.getDate() + (dia === 0 ? 1 : dia === 6 ? 2 : 1 - dia));
  return d;
}
const hojeIso = iso(new Date());
const segunda = segundaDaSemana();
const naSemana = (n: number, hora: string) => {
  const d = new Date(segunda);
  d.setDate(d.getDate() + n);
  return `${iso(d)}T${hora}:00`;
};
const amanhaUtil = `${iso(diaUtil(1))}T09:00:00`;
const futuro = `${iso(diaUtil(3))}T10:00:00`;
const passado = (() => {
  const d = new Date();
  d.setDate(d.getDate() - 5);
  return `${iso(d)}T08:00:00`;
})();

const especialidades = [
  { id: 1, nome: "Pilates" },
  { id: 2, nome: "Fisioterapia" },
  { id: 3, nome: "RPG" },
];
const salas = [
  { id: 1, nome: "Sala 1", capacidade: 4, quantidadeMaximaAlunos: 4, quantidadeEquipamentosPCD: 1, especialidades: [{ id: 1, nome: "Pilates" }] },
  { id: 2, nome: "Sala 2", capacidade: 2 },
];
const professores = [
  { id: 2, nome: "Bia Costa", email: "bia@exemplo.com", cargo: "Fisioterapeuta", telefone: "11987654321", status: true, foto: null, especialidades: [especialidades[0]] },
  { id: 4, nome: "Caio Reis", email: "caio@exemplo.com", cargo: "Professor", telefone: "1133334444", status: false, foto: "imagens/c.jpg", especialidades },
];
const alunos = [
  { id: 3, nome: "Carlos Lima", email: "carlos@exemplo.com", cpf: "52998224725", telefone: "11912345678", dataNascimento: "1990-05-10", status: true, notificacaoAtiva: true, alunoComLimitacoesFisicas: true, foto: null, observacoes: "Dor lombar", endereco: { cep: "01310-100", rua: "Av. Paulista", logradouro: "Av. Paulista", numero: "1000", bairro: "Bela Vista", cidade: "São Paulo", estado: "São Paulo", uf: "SP" } },
  { id: 5, nome: "Duda Alves", email: "duda@exemplo.com", dataNascimento: "1985-01-20", status: false, notificacaoAtiva: false, alunoComLimitacoesFisicas: false, foto: "imagens/d.jpg" },
];
const secretarias = [{ id: 6, nome: "Eva Rocha", email: "eva@exemplo.com", cargo: "Secretária", telefone: "11955554444", status: true }];
const conflito = {
  id: 7,
  agendamentoId: 10,
  professorAusenteId: 2,
  professorAusente: "Bia Costa",
  dataHoraAula: naSemana(1, "09:00"),
  descricaoAula: "Pilates com Carlos",
  prazo: naSemana(1, "07:00"),
  status: "PENDENTE",
};
const agendamentos = [
  { id: 10, dataHora: naSemana(1, "09:00"), especialidade: "Pilates", especialidadeId: 1, professorNome: "Bia Costa", professorId: 2, salaNome: "Sala 1", salaId: 1, alunos: [{ id: 3, nome: "Carlos Lima", observacao: "Dor lombar", alunoComLimitacoesFisicas: true, foto: null }], conflitoAusencia: conflito },
  { id: 11, dataHora: naSemana(2, "14:00"), especialidade: "RPG", especialidadeId: 3, professor: "Caio Reis", idProfessor: 4, sala: "Sala 2", salaId: 2, alunos: [{ id: 5, nome: "Duda Alves", foto: "imagens/d.jpg" }] },
  { id: 12, dataHora: `${hojeIso}T18:00:00`, especialidade: "Fisioterapia", especialidadeId: 2, professorNome: "Bia Costa", professorId: 2, salaNome: "Sala 1", salaId: 1, alunos: [] },
];
const ausencias = [{ id: 20, professorId: 2, dataInicio: naSemana(3, "08:00"), dataFim: naSemana(3, "12:00"), motivo: "Consulta" }];
const aulasAluno = [
  { agendamentoId: 10, dataHora: amanhaUtil, duracaoMinutos: 60, especialidade: "Pilates", professor: "Bia Costa", professorId: 2, professorFoto: null, sala: "Sala 1", situacao: "AGENDADA", presencaConfirmada: false, podeCancelar: true, cancelamentoSemPerda: true, aulaDevolvida: null, foraDoPrazo: null, canceladoEm: null },
  { agendamentoId: 11, dataHora: futuro, duracaoMinutos: 60, especialidade: "RPG", professor: "Caio Reis", professorId: 4, professorFoto: "imagens/c.jpg", sala: "Sala 2", situacao: "AGENDADA", presencaConfirmada: true, podeCancelar: true, cancelamentoSemPerda: false, aulaDevolvida: null, foraDoPrazo: null, canceladoEm: null },
  { agendamentoId: 13, dataHora: passado, duracaoMinutos: 60, especialidade: "Pilates", professor: "Bia Costa", professorId: 2, professorFoto: null, sala: "Sala 1", situacao: "REALIZADA", presencaConfirmada: true, podeCancelar: false, cancelamentoSemPerda: false, aulaDevolvida: null, foraDoPrazo: null, canceladoEm: null },
  { agendamentoId: 14, dataHora: passado, duracaoMinutos: 60, especialidade: "RPG", professor: null, professorId: null, professorFoto: null, sala: null, situacao: "CANCELADA", presencaConfirmada: false, podeCancelar: false, cancelamentoSemPerda: false, aulaDevolvida: true, foraDoPrazo: false, canceladoEm: passado },
];
const pacotes = [
  { especialidadeId: 1, especialidade: "Pilates", saldo: 2 },
  { especialidadeId: 3, especialidade: "RPG", saldo: -1 },
];
const solicitacao = {
  id: 30, alunoId: 3, aluno: "Carlos Lima", especialidadeId: 1, especialidade: "Pilates", professorId: 2, professor: "Bia Costa",
  dataHora: futuro, observacao: "Prefiro de manhã", status: "PENDENTE", agendamentoId: null, criadoEm: passado,
  respondidoEm: null, respondidoPor: null, resposta: null,
};
const diagnosticos = [
  { id: 1, alunoId: 3, condicao: "Hérnia de disco", regiaoCorporal: "COLUNA_LOMBAR", descricao: "L4-L5", origem: "LAUDO_MEDICO", ativo: true, dataRegistro: passado, registradoPor: "Bia" },
  { id: 2, alunoId: 3, condicao: "Tendinite", regiaoCorporal: "OMBRO", origem: "AUTODECLARADO", ativo: false, dataRegistro: passado },
];
const evidencias = [{ id: 40, titulo: "Pilates para lombalgia", link: "https://pubmed.ncbi.nlm.nih.gov/123/", tipoReferencia: "ARTIGO", ano: 2023, nota: "Bom resumo", salvoPor: "Bia", salvoEm: passado }];
const anexos = [
  { id: 50, diagnosticoId: 1, nome: "laudo.pdf", tipo: "application/pdf", tamanho: 120000, criadoEm: passado, criadoPor: "Eva" },
  { id: 51, diagnosticoId: 1, nome: "raio-x.jpg", tipo: "image/jpeg", tamanho: 800, criadoEm: passado, criadoPor: "Eva" },
];

export const mockDados = {
  hojeIso,
  amanhaUtil,
  futuro,
  especialidades,
  salas,
  professores,
  alunos,
  secretarias,
  agendamentos,
  ausencias,
  aulasAluno,
  pacotes,
  solicitacao,
  diagnosticos,
  conflito,
  usuario: {
    id: 1,
    nome: "Ana Souza",
    email: "ana@exemplo.com",
    role: "SECRETARIA",
    cargo: "Secretária",
    cpf: "52998224725",
    telefone: "11987654321",
    dataNascimento: "1992-03-15",
    endereco: { cep: "01310-100", rua: "Av. Paulista", numero: "1000", bairro: "Bela Vista", cidade: "São Paulo", estado: "São Paulo", uf: "SP" },
    especialidades: [especialidades[0]],
    foto: null,
    observacoes: null,
    notificacaoAtiva: true,
    primeiroAcesso: false,
    status: true,
  },
  notificacoes: [
    { id: 1, tipo: "AULA_AGENDADA", titulo: "Aula marcada", mensagem: "Pilates amanhã às 09:00", agendamentoId: 10, lida: false, criadaEm: passado },
    { id: 2, tipo: "AULA_CANCELADA", titulo: "Aula cancelada", mensagem: "RPG cancelada", agendamentoId: null, lida: true, criadaEm: passado },
  ],

  get(url: string, config?: any): unknown {
    const u = url.replace(/^\/+/, "");
    const regras: [RegExp, unknown][] = [
      [/^api\/alunos\/paginacao/, { alunos, totalPaginas: 2, totalRegistros: 7, paginaAtual: config?.params?.pagina ?? 0 }],
      [/^api\/professores\/paginacao/, { professores, totalPaginas: 1, totalRegistros: 2 }],
      [/^api\/alunos\/\d+\/creditos/, [
        { especialidadeId: 1, especialidade: "Pilates", restantes: 3, utilizados: 2, agendados: 1 },
        { especialidadeId: 2, especialidade: "Fisioterapia", restantes: 0, utilizados: 0, agendados: 0 },
        { especialidadeId: 3, especialidade: "RPG", restantes: -1, utilizados: 4, agendados: 0 },
      ]],
      [/^api\/alunos\/\d+\/pacotes/, pacotes],
      [/^api\/alunos\/\d+\/diagnosticos\/\d+\/anexos/, anexos],
      [/^api\/alunos\/\d+\/diagnosticos/, diagnosticos],
      [/^api\/alunos\/\d+\/evidencias/, evidencias],
      [/^api\/alunos\/\d+$/, alunos[0]],
      [/^api\/alunos$/, alunos],
      [/^api\/professores\/\d+$/, professores[0]],
      [/^api\/professores$/, professores],
      [/^api\/secretarias\/\d+$/, secretarias[0]],
      [/^api\/secretarias$/, secretarias],
      [/^api\/especialidades\/salas/, salas],
      [/^api\/especialidades\/professores/, professores],
      [/^api\/especialidades/, especialidades],
      [/^api\/salas/, salas],
      [/^api\/agendamentos\/verificar-pacote/, { possuiPacote: true, saldo: 2, temPacote: true, aulasRestantes: 2 }],
      [/^api\/agendamentos\/\d+\/historico/, [
        { id: 1, acao: "CONFLITO_AUSENCIA", autor: "Sistema", detalhe: "Professora ausente", registradoEm: passado },
        { id: 2, acao: "PROFESSOR_TROCADO", autor: "Eva", detalhe: "Caio substitui", registradoEm: passado },
      ]],
      [/^api\/agendamentos\/\d+$/, agendamentos[0]],
      [/^api\/agendamentos/, agendamentos],
      [/^api\/ausencias/, ausencias],
      [/^api\/conflitos-ausencia\/\d+\/substitutos/, [{ id: 4, nome: "Caio Reis" }]],
      [/^api\/conflitos-ausencia/, [conflito]],
      [/^api\/solicitacoes-agendamento\/\d+\/opcoes/, { professores: [{ id: 2, nome: "Bia Costa", foto: null }], salas: [{ id: 1, nome: "Sala 1", capacidade: 4 }] }],
      [/^api\/solicitacoes-agendamento/, [solicitacao]],
      [/^api\/aluno\/aulas\/\d+/, ((): unknown => { const id = Number(u.split("/").pop()); return aulasAluno.find((a) => a.agendamentoId === id) ?? aulasAluno[0]; })()],
      [/^api\/aluno\/aulas/, aulasAluno],
      [/^api\/aluno\/pacotes/, pacotes],
      [/^api\/aluno\/creditos/, [{ especialidadeId: 1, especialidade: "Pilates", restantes: 2, utilizados: 3, agendados: 1 }]],
      [/^api\/aluno\/perfil/, { id: 3, nome: "Carlos Lima", email: "carlos@exemplo.com", telefone: "11912345678", status: true, notificacaoAtiva: true, foto: null }],
      [/^api\/aluno\/solicitacoes\/especialidades/, [
        { especialidadeId: 1, especialidade: "Pilates", creditosDisponiveis: 2, professores: [{ id: 2, nome: "Bia Costa", foto: null }] },
        { especialidadeId: 3, especialidade: "RPG", creditosDisponiveis: 0, professores: [] },
      ]],
      [/^api\/aluno\/solicitacoes\/horarios/, [
        { dataHora: amanhaUtil, tipo: "TURMA", agendamentoId: 10, professorId: 2, professor: "Bia Costa", sala: "Sala 1", vagas: 2, professores: [] },
        { dataHora: futuro, tipo: "SOLICITAR", agendamentoId: null, professorId: null, professor: null, sala: null, vagas: null, professores: [{ id: 2, nome: "Bia Costa", foto: null }] },
      ]],
      [/^api\/aluno\/solicitacoes/, [solicitacao, { ...solicitacao, id: 31, status: "RECUSADA", resposta: "Sem horário" }]],
      [/^api\/(aluno\/)?dashboard\/aluno|^api\/aluno\/dashboard/, {
        de: hojeIso, ate: hojeIso, aulasRealizadas: 8, aulasCanceladas: 1, aulasPerdidas: 1, aulasAgendadas: 2,
        especialidadeMaisFrequente: "Pilates", diaSemanaMaisFrequente: "SEGUNDA", saldoTotal: 1, pacotes,
        aulasPorEspecialidade: [{ nome: "Pilates", quantidade: 6 }, { nome: "RPG", quantidade: 2 }],
        aulasPorDiaSemana: [{ nome: "SEGUNDA", quantidade: 5 }, { nome: "QUARTA", quantidade: 3 }],
        proximaAula: aulasAluno[0], horarioMaisFrequente: "09:00",
      }],
      [/^api\/dashboard\/professor/, {
        kpisProfessorDTO: { qtdTotalSessoesRealizadas: 40, qtdAlunosAtendidos: 12, diaSemanaComMaiorAtendimento: "TERCA", especialidadeMaisRequisitada: "Pilates" },
        agendamentosPorDiasDTO: [{ diaSemana: "SEGUNDA", totalAgendamentos: 5 }, { diaSemana: "TERCA", totalAgendamentos: 9 }],
        aulasPorEspecialidadesDTO: [{ especialidade: "Pilates", percentualAulas: 70 }, { especialidade: "RPG", percentualAulas: 30 }],
      }],
      [/^api\/dashboard\/geral/, {
        agendamentosPorDias: [{ diaSemana: "SEGUNDA", totalAgendamentos: 5 }, { diaSemana: "SEXTA", totalAgendamentos: 8 }],
        qtdSessoesPorProfessor: [{ nomeProfessor: "Bia Costa", totalAgendamentosPorProfessor: 9 }, { nomeProfessor: "Caio Reis", totalAgendamentosPorProfessor: 4 }],
        qtdDeAlunosAtendidos: 15,
      }],
      [/^api\/dashboard\/etl/, {
        kpis: { estudos: 1200, referencias: 3400, pctResumo: 82.5, pctRandomizado: 40.1, atualizadoEm: passado, snapshot: "2026-11", cargaId: 3 },
        grupos: [{ grupo: "LOMBAR", rotulo: "Coluna lombar", estudos: 500 }, { grupo: "OMBRO", rotulo: "Ombro", estudos: 300 }],
        anos: [{ ano: 2024, estudos: 400 }, { ano: 2025, estudos: 600 }],
      }],
      [/^api\/dashboard\/tendencias/, {
        professorId: null, dias: 30, especialidadeMaisProcurada: "Pilates",
        porEspecialidade: [
          { especialidade: "Pilates", quantidade: 20, percentual: 50 }, { especialidade: "RPG", quantidade: 8, percentual: 20 },
          { especialidade: "Fisioterapia", quantidade: 6, percentual: 15 }, { especialidade: "Osteopatia", quantidade: 3, percentual: 7.5 },
          { especialidade: "Shiatsu", quantidade: 2, percentual: 5 }, { especialidade: "Acupuntura", quantidade: 1, percentual: 2.5 },
        ],
        agrupamento: "SEMANA",
        linhaDoTempo: [{ inicio: passado.slice(0, 10), quantidade: 7 }, { inicio: hojeIso, quantidade: 9 }],
        totalAgendamentos: 40,
      }],
      [/^api\/notificacoes\/nao-lidas/, { naoLidas: 1 }],
      [/^api\/notificacoes/, this.notificacoes],
      [/^api\/ia\/conversas\/\d+/, { id: 1, titulo: "Agenda", mensagens: [], etapas: [] }],
      [/^api\/ia\/conversas/, []],
    ];
    for (const [p, r] of regras) if (p.test(u)) return r;
    return [];
  },

  respostaEscrita(url: string, corpo?: any): unknown {
    const u = url.replace(/^\/+/, "");
    if (/\/foto$/.test(u)) return { foto: "imagens/nova.jpg" };
    if (/^api\/aluno\/solicitacoes$/.test(u)) return { tipo: "SOLICITADA", mensagem: "Pedido enviado", agendamentoId: null, solicitacao };
    if (/^api\/aluno\/aulas\/\d+$/.test(u)) return { aulaDevolvida: true, foraDoPrazo: false, mensagem: "Aula cancelada" };
    if (/^api\/alunos$/.test(u)) return { id: 99, ...(corpo || {}) };
    if (/^api\/(professores|secretarias)/.test(u)) return { id: 98, ...(corpo || {}) };
    if (/diagnosticos\/\d+\/anexos$/.test(u)) return anexos[0];
    if (/diagnosticos/.test(u)) return { ...diagnosticos[0], ...(corpo || {}) };
    if (/^api\/alunos\/\d+\/evidencias$/.test(u)) return evidencias[0];
    if (/^api\/ia\/evidencias/.test(u)) {
      return {
        status: "OK", mensagem: null, termosUsados: "lombalgia", idade: 36, grupos: ["LOMBAR"], aviso: "Use com critério clínico",
        resumoIA: "Exercícios de **estabilização** ajudam.",
        estudos: [
          { indice: 1, tituloArtigo: "Pilates e dor lombar", link: "https://pubmed.ncbi.nlm.nih.gov/1/", tipoReferencia: "ARTIGO", ano: 2022, resumo: "Melhora da dor" },
          { indice: 2, tituloEstudo: "Ensaio clínico", link: "https://clinicaltrials.gov/x/", tipoReferencia: "ENSAIO", ano: 2021 },
          { indice: 3, tituloArtigo: "Link fora", link: "https://outro.site/x" },
        ],
        sugestoesExercicios: [{ nome: "Ponte", descricao: "3x10", cuidados: "Sem dor", estudoApoio: 1 }, { nome: "Gato", estudoApoio: null }],
      };
    }
    return {};
  },
};
