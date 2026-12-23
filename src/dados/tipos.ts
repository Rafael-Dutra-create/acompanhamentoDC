import type {AreaId, MarcaId} from "@/src/tema";

export interface Escritorio {
    id: number;
    nome: string;
    nomeCurto: string;
    /** Linha menor sob o nome, no logo. */
    complemento?: string;
    marca: MarcaId;
    logoSerifado?: boolean;
    emailDocumentos: string | null;
    horario: string | null;
    codigoConvite: string;
}

export interface Cliente {
    id: number;
    nome: string;
    email: string;
    celular: string;
    escritorioIds: number[];
}

export interface Andamento {
    id: number;
    /** AAAA-MM-DD */
    data: string;
    titulo: string;
    explicacao: string;
}

export interface Compromisso {
    /** AAAA-MM-DD */
    data: string;
    hora: string;
    titulo: string;
    orientacao: string;
}

/** falta: o cliente precisa enviar. enviado: aguarda conferência. recebido: o escritório confirmou. */
export type SituacaoDocumento = "falta" | "enviado" | "recebido";

export interface Documento {
    id: number;
    nome: string;
    situacao: SituacaoDocumento;
}

export interface Processo {
    id: number;
    clienteId: number;
    escritorioId: number;
    numero: string;
    area: AreaId;
    titulo: string;
    responsavel: string;
    /** Posição em ETAPAS. */
    etapa: number;
    /** AAAA-MM-DD, só quando já terminou. */
    concluidoEm?: string;
    /** O que o cliente precisa saber quando não há compromisso marcado. */
    situacao: string;
    compromisso?: Compromisso;
    prazoDocumentos?: string;
    documentos: Documento[];
    andamentos: Andamento[];
}

export const ETAPAS = ["Início", "Audiência", "Sentença", "Fim"] as const;

export interface Mensagem {
    id: string;
    processoId: number;
    autor: "cliente" | "escritorio";
    tipo: "texto" | "foto" | "audio" | "pedido";
    texto?: string;
    /** Endereço local ou remoto da foto ou do áudio. */
    uri?: string;
    /** Duração do áudio, em segundos. */
    duracao?: number;
    /** Data e hora em ISO. */
    enviadaEm: string;
    lida: boolean;
    envio?: "enviando" | "erro";
}
