import type {Cliente, Escritorio, Mensagem, Processo} from "./tipos";

// TODO: Trocar por dados reais da API. Tudo aqui é exemplo.

export const ESCRITORIOS_MOCK: Escritorio[] = [
    {
        id: 1,
        nome: "Cota & Dutra Advogados Associados",
        nomeCurto: "Cota & Dutra",
        complemento: "Advogados Associados",
        marca: "marinho",
        logoSerifado: true,
        emailDocumentos: "documentos@example.com",
        horario: null,
        codigoConvite: "DC-4827",
    },
    {
        id: 2,
        nome: "Almeida & Rocha Advocacia",
        nomeCurto: "Almeida & Rocha",
        marca: "rubi",
        emailDocumentos: "contato@example.com",
        horario: "Segunda a sexta, das 9h às 18h",
        codigoConvite: "AR-1950",
    },
];

export const CLIENTES_MOCK: Cliente[] = [
    {id: 1, nome: "João Silva", email: "joao@teste.com", celular: "(21) 95555-0100", escritorioIds: [1]},
    {id: 2, nome: "Maria Santos", email: "maria@teste.com", celular: "(21) 95555-0101", escritorioIds: [1, 2]},
];

export const PROCESSOS_MOCK: Processo[] = [
    {
        id: 1,
        clienteId: 1,
        escritorioId: 1,
        numero: "1000872-41.2026.5.01.0011",
        area: "trabalhista",
        titulo: "Reclamação trabalhista",
        responsavel: "Equipe trabalhista",
        etapa: 1,
        situacao: "Aguardando audiência",
        compromisso: {
            data: "2027-02-04",
            hora: "14h",
            titulo: "Você precisa ir à audiência",
            orientacao: "Leve um documento com foto e chegue 30 minutos antes.",
        },
        prazoDocumentos: "2027-01-20",
        documentos: [
            {id: 1, nome: "Holerites de junho a agosto", situacao: "falta"},
            {id: 2, nome: "Termo de rescisão", situacao: "falta"},
            {id: 3, nome: "Carteira de trabalho", situacao: "recebido"},
        ],
        andamentos: [
            {id: 1, data: "2026-11-09", titulo: "Processo iniciado", explicacao: "Seu pedido foi entregue à 11ª Vara do Trabalho do Rio de Janeiro."},
            {id: 2, data: "2026-11-24", titulo: "Empresa avisada", explicacao: "A empresa recebeu o processo e vai preparar a defesa."},
            {id: 3, data: "2026-12-10", titulo: "Audiência marcada", explicacao: "O juiz marcou o primeiro encontro entre você e a empresa."},
        ],
    },
    {
        id: 2,
        clienteId: 1,
        escritorioId: 1,
        numero: "0804521-33.2026.8.19.0001",
        area: "civel",
        titulo: "Indenização por danos morais",
        responsavel: "Equipe cível",
        etapa: 0,
        situacao: "Nada a fazer. Aguardando o juiz",
        documentos: [],
        andamentos: [
            {id: 4, data: "2026-10-05", titulo: "Processo iniciado", explicacao: "Seu pedido foi entregue à Justiça. O próximo passo é o juiz analisar."},
        ],
    },
    {
        id: 3,
        clienteId: 1,
        escritorioId: 1,
        numero: "0802210-08.2026.8.19.0002",
        area: "familia",
        titulo: "Divórcio consensual",
        responsavel: "Equipe de família",
        etapa: 3,
        concluidoEm: "2026-08-14",
        situacao: "Processo concluído",
        documentos: [],
        andamentos: [
            {id: 5, data: "2026-06-02", titulo: "Processo iniciado", explicacao: "O acordo de divórcio foi entregue ao juiz."},
            {id: 6, data: "2026-08-14", titulo: "Processo concluído", explicacao: "O juiz aprovou o acordo e o divórcio está valendo."},
        ],
    },
    {
        id: 4,
        clienteId: 2,
        escritorioId: 1,
        numero: "0809934-70.2026.8.19.0001",
        area: "bancario",
        titulo: "Cobrança indevida do banco",
        responsavel: "Equipe bancária",
        etapa: 0,
        situacao: "Nada a fazer. Aguardando o banco responder",
        documentos: [],
        andamentos: [
            {id: 7, data: "2026-11-18", titulo: "Processo iniciado", explicacao: "O banco vai ser avisado e terá um prazo para responder."},
        ],
    },
    {
        id: 5,
        clienteId: 2,
        escritorioId: 2,
        numero: "5003118-20.2026.4.02.5101",
        area: "tributario",
        titulo: "Restituição de imposto de renda",
        responsavel: "Jonas Almeida",
        etapa: 0,
        situacao: "Envie o laudo para seguirmos",
        documentos: [{id: 4, nome: "Laudo médico", situacao: "falta"}],
        andamentos: [
            {id: 8, data: "2026-12-01", titulo: "Processo iniciado", explicacao: "Pedimos à Justiça a devolução do imposto pago."},
        ],
    },
];

export const MENSAGENS_MOCK: Mensagem[] = [
    {id: "m1", processoId: 1, autor: "cliente", tipo: "texto", texto: "Vi que marcaram a audiência. Preciso levar testemunha?", enviadaEm: "2026-12-10T13:40:00", lida: true},
    {id: "m2", processoId: 1, autor: "escritorio", tipo: "texto", texto: "Sim, leve quem trabalhou com você. Me mande os nomes até 20 de janeiro.", enviadaEm: "2026-12-10T13:47:00", lida: true},
    {id: "m3", processoId: 1, autor: "cliente", tipo: "texto", texto: "Certo. E os documentos?", enviadaEm: "2026-12-10T14:02:00", lida: true},
    {id: "m4", processoId: 1, autor: "escritorio", tipo: "pedido", enviadaEm: "2026-12-10T14:10:00", lida: false},
];

/** Cliente criado pelo convite: ainda sem processos. */
export function novoCliente(dados: {nome: string; email: string; celular: string}, escritorioId: number): Cliente {
    return {id: Date.now(), ...dados, escritorioIds: [escritorioId]};
}
