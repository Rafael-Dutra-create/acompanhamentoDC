import type {AreaId, MarcaId} from "@/src/tema";

export interface Escritorio {
    id: number;
    nome: string;
    marca: MarcaId;
    /** Endereço da imagem. Nulo quando o escritório não enviou uma. */
    logo: string | null;
    /** Falso quando o escritório está fora do ar. Os processos dele não aparecem. */
    liberado: boolean;
    /** Cadastro da pessoa neste escritório. */
    clienteId: number;
    telefone: string | null;
    horario: string | null;
}

export type Papel = "admin" | "advogado" | "assistente";

/** Escritório em que a pessoa trabalha. */
export interface VinculoEquipe {
    id: number;
    nome: string;
    marca: MarcaId;
    /** Endereço da imagem. Nulo quando o escritório não enviou uma. */
    logo: string | null;
    papel: Papel;
    /** Falso quando a assinatura não permite novos clientes, processos e convites. */
    podeCadastrar: boolean;
}

export interface Usuario {
    id: number;
    nome: string;
    email: string;
    /** A conta nova só funciona depois que a pessoa prova que o e-mail é dela. */
    emailConfirmado: boolean;
    /** Para onde foi o código que falta digitar: o e-mail novo, ou o da própria conta se ela é nova. */
    emailPendente: string | null;
    celular: string | null;
}

export interface Andamento {
    id: number;
    /** AAAA-MM-DD */
    data: string;
    titulo: string;
    explicacao: string;
}

/** "outro" é perícia, ou o que foi marcado antes de existir o tipo. */
export type TipoDeCompromisso = "audiencia" | "reuniao" | "outro";

/** Audiência, perícia ou reunião. Dia e hora de São Paulo: não converter para o fuso do aparelho. */
export interface Compromisso {
    id: number;
    /** AAAA-MM-DD */
    data: string;
    /** HH:MM */
    hora: string;
    titulo: string;
    tipo: TipoDeCompromisso;
    orientacao: string | null;
}

export interface Processo {
    id: number;
    escritorioId: number;
    numero: string;
    /** Define a cor da pasta. */
    area: AreaId;
    /** Como o escritório escreveu. */
    areaNome: string;
    titulo: string;
    responsavel: string;
    situacao: string;
    /** O que o escritório quer que o cliente saiba sobre o caso. */
    descricao: string | null;
    /** Há andamento que o cliente ainda não viu. */
    novidade: boolean;
    /** Quantos documentos o cliente ainda precisa enviar. Só vem para o cliente. */
    documentosPendentes: number;
    /** Só quando o escritório escolheu mostrar. */
    etapa?: EtapaId;
    /** O próximo, se houver. */
    compromisso?: Compromisso;
}

export const ETAPAS = [
    {id: "inicio", nome: "Início"},
    {id: "audiencia", nome: "Audiência"},
    {id: "sentenca", nome: "Sentença"},
    {id: "fim", nome: "Fim"},
] as const;
export type EtapaId = typeof ETAPAS[number]["id"];
