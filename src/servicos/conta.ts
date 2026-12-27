import * as SecureStore from "expo-secure-store";
import {Platform} from "react-native";
import type {Escritorio, Papel, Usuario, VinculoEquipe} from "@/src/dados/tipos";
import {MarcaId, marcas} from "@/src/tema";
import {chamarApi, enderecoApi, ErroApi} from "./api";

export interface Tokens {
    token: string;
    refresh_token: string;
}

const CHAVE = "acompanhamentodc.sessao";
const naWeb = Platform.OS === "web";

let tokens: Tokens | null = null;
let renovando: Promise<Tokens> | null = null;
let aoEncerrar = () => {};
let aoFaltarConfirmar = () => {};

/** Chamado quando a API recusa a sessão: expirou ou foi encerrada em outro lugar. */
export function ouvirEncerramento(ouvinte: () => void) {
    aoEncerrar = ouvinte;
}

/** Chamado quando a API recusa algo porque o e-mail da conta não foi confirmado. */
export function ouvirFaltaConfirmar(ouvinte: () => void) {
    aoFaltarConfirmar = ouvinte;
}

export async function guardarTokens(novos: Tokens | null): Promise<void> {
    tokens = novos && {token: novos.token, refresh_token: novos.refresh_token};
    const texto = tokens && JSON.stringify(tokens);
    if (naWeb) {
        if (texto) localStorage.setItem(CHAVE, texto);
        else localStorage.removeItem(CHAVE);
    } else if (texto) await SecureStore.setItemAsync(CHAVE, texto);
    else await SecureStore.deleteItemAsync(CHAVE);
}

/** Lê a sessão guardada no aparelho. Diz se há uma. */
export async function lerTokens(): Promise<boolean> {
    try {
        const texto = naWeb ? localStorage.getItem(CHAVE) : await SecureStore.getItemAsync(CHAVE);
        tokens = texto ? JSON.parse(texto) : null;
    } catch {
        // Um backup restaurado em outro aparelho não pode ser lido: a pessoa entra de novo.
        tokens = null;
    }
    return tokens !== null;
}

/** A parte do meio do token, com a pessoa e a sessão. A validade fica de fora, porque muda a cada renovação. */
function donoDe({token}: Tokens): string {
    try {
        const {exp: _exp, iat: _iat, nbf: _nbf, jti: _jti, ...dono} = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        return JSON.stringify(dono);
    } catch {
        return token;
    }
}

const guardadosNoNavegador = (): Tokens | null => JSON.parse(localStorage.getItem(CHAVE) ?? "null");

/** As abas do navegador dividem a mesma sessão: uma renova por vez, e as outras aproveitam. */
async function pedirRenovacao(usados: Tokens): Promise<Tokens> {
    const pedir = () => chamarApi<Tokens>("POST", "/auth/refresh", {corpo: {refresh_token: usados.refresh_token}});
    if (!naWeb) return pedir();
    const pedirSePreciso = async () => {
        const guardados = guardadosNoNavegador();
        if (guardados && guardados.refresh_token !== usados.refresh_token && donoDe(guardados) === donoDe(usados)) return guardados;
        const novos = await pedir();
        // Guarda antes de soltar a trava, para a próxima aba já encontrar.
        if (tokens === usados) await guardarTokens(novos);
        return novos;
    };
    // Fora de https, o navegador não oferece a trava.
    return navigator.locks ? navigator.locks.request(CHAVE, pedirSePreciso) : pedirSePreciso();
}

// Cada renovação invalida o refresh token anterior. Chamadas simultâneas precisam dividir a mesma.
function renovar(usados: Tokens): Promise<Tokens> {
    if (tokens && tokens !== usados) return Promise.resolve(tokens);
    renovando ??= (async () => {
        try {
            const novos = await pedirRenovacao(usados);
            // Se a pessoa saiu nesse meio-tempo, não volta a guardar.
            if (tokens === usados) await guardarTokens(novos);
            return novos;
        } catch (e) {
            if (e instanceof ErroApi && e.status === 401 && tokens === usados) {
                await guardarTokens(null);
                aoEncerrar();
            }
            throw e;
        } finally {
            renovando = null;
        }
    })();
    return renovando;
}

async function chamarCom<T>(token: string, metodo: string, rota: string, corpo?: unknown): Promise<T> {
    try {
        return await chamarApi<T>(metodo, rota, {corpo, token});
    } catch (e) {
        if (e instanceof ErroApi && e.codigo === "email_nao_confirmado") aoFaltarConfirmar();
        throw e;
    }
}

/** Chama a API como a pessoa que entrou e renova o acesso quando ele expira. */
export async function chamarLogado<T>(metodo: string, rota: string, corpo?: unknown): Promise<T> {
    const usados = tokens;
    if (!usados) throw new ErroApi("Entre de novo para continuar.", "sem_sessao", 401);
    try {
        return await chamarCom<T>(usados.token, metodo, rota, corpo);
    } catch (e) {
        if (!(e instanceof ErroApi) || e.status !== 401 || !tokens) throw e;
    }
    const {token} = await renovar(usados);
    return chamarCom<T>(token, metodo, rota, corpo);
}

/** Para o que não passa por chamarLogado: fotos, áudios e o tempo real. */
export const tokenAtual = () => tokens?.token;

export interface Pagina<T> {
    itens: T[];
    proximo_cursor: string | null;
}

/** Busca todas as páginas de uma lista. */
export async function listarTudo<T>(rota: string): Promise<T[]> {
    const itens: T[] = [];
    let cursor: string | null = null;
    do {
        const pagina: Pagina<T> = await chamarLogado("GET", `${rota}${rota.includes("?") ? "&" : "?"}limite=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
        itens.push(...pagina.itens);
        cursor = pagina.proximo_cursor;
    } while (cursor);
    return itens;
}

export const login = (email: string, password: string) =>
    chamarApi<Tokens>("POST", "/auth/login", {corpo: {email: email.trim(), password}});

/** `convite`: o código do link. Com o cadastro fechado, só ele permite criar a conta. */
export const criarConta = (dados: {name: string; email: string; password: string; telefone: string; convite?: string}) =>
    chamarApi<Tokens>("POST", "/auth/register", {corpo: dados});

/** A API responde igual quando o e-mail não tem conta. */
export const pedirNovaSenha = (email: string) =>
    chamarApi<void>("POST", "/auth/esqueci-senha", {corpo: {email: email.trim()}});

/** Também encerra todas as sessões da conta. */
export const redefinirSenha = (token: string, password: string) =>
    chamarApi<void>("POST", "/auth/redefinir-senha", {corpo: {token, password}});

/** Encerra a sessão também no servidor. Sem internet, vale ao menos neste aparelho. */
export async function sairDaConta(): Promise<void> {
    chamarLogado("POST", "/auth/logout").catch(() => undefined);
    await guardarTokens(null);
}

/** Celular vazio apaga o que estava salvo. */
export const mudarMeusDados = (dados: {name: string; telefone: string}) => chamarLogado<void>("PATCH", "/me", dados);

/** Encerra a sessão dos outros aparelhos. Esta continua. */
export const trocarSenha = (senha_atual: string, senha_nova: string) => chamarLogado<void>("PUT", "/me/senha", {senha_atual, senha_nova});

/** Manda um código ao e-mail novo. O da conta só muda depois de confirmar. */
export const pedirTrocaDeEmail = (email: string, senha_atual: string) => chamarLogado<void>("POST", "/me/email", {email, senha_atual});
export const confirmarEmail = (codigo: string) => chamarLogado<void>("POST", "/me/email/confirmar", {codigo});
/** Manda o código que confirma o e-mail da conta nova. `token`: logo após o cadastro, antes de entrar. */
export const enviarCodigo = (token?: string) =>
    token ? chamarApi<void>("POST", "/me/email/codigo", {token}) : chamarLogado<void>("POST", "/me/email/codigo");
export const desistirDoEmail = () => chamarLogado<void>("DELETE", "/me/email");

export const salvarPushToken = (token: string, plataforma: "android" | "ios") =>
    chamarLogado<void>("PUT", "/me/push-token", {token, plataforma});

export interface Convite {
    escritorio: string;
    marca: MarcaId;
    logo: string | null;
    email: string;
    /** Nulo quando o convite é para cliente. */
    papel: string | null;
}

/** A API devolve só a rota da imagem, que abre sem login. */
const lerLogo = (logo?: string | null) => (logo ? enderecoApi() + logo : null);

export async function buscarConvite(codigo: string): Promise<Convite> {
    const convite = await chamarApi<Convite>("GET", `/convites/${codigo}`);
    return {...convite, logo: lerLogo(convite.logo)};
}

export const aceitarConvite = (codigo: string, token: string) => chamarApi<void>("POST", `/convites/${codigo}/aceitar`, {token});

export interface Conta {
    usuario: Usuario;
    /** Escritórios que atendem a pessoa. */
    escritorios: Escritorio[];
    /** Escritórios em que a pessoa trabalha. */
    equipe: VinculoEquipe[];
    daEquipe: boolean;
    /** Administra o sistema inteiro. Essa conta é separada: não trabalha em escritório nem é cliente de um. */
    daAdministracao: boolean;
}

interface Me {
    id: number;
    name: string;
    email: string;
    /** Não vem da API antiga, em que toda conta vale. */
    email_confirmado?: boolean;
    email_pendente?: string | null;
    telefone: string | null;
    escritorios: {escritorio_id: number; nome: string; marca: string; logo?: string | null; papel: Papel; pode_cadastrar: boolean}[];
    clientes: {
        cliente_id: number; escritorio_id: number; nome: string; marca: string; logo?: string | null; liberado: boolean;
        telefone?: string | null; horario_atendimento?: string | null;
    }[];
}

const lerMarca = (marca: string): MarcaId => (marca in marcas ? marca as MarcaId : "rubi");

/** A conta não diz se é da administração: quem não é recebe 403. */
async function administraSistema(): Promise<boolean> {
    try {
        await chamarLogado("GET", "/plataforma/resumo");
        return true;
    } catch (e) {
        if (e instanceof ErroApi && e.status === 403) return false;
        throw e;
    }
}

export async function buscarConta(): Promise<Conta> {
    const me = await chamarLogado<Me>("GET", "/me");
    const emailConfirmado = me.email_confirmado !== false;
    // Só pergunta por quem não tem outro lugar para ir.
    const daAdministracao = emailConfirmado && me.escritorios.length === 0 && me.clientes.length === 0 && await administraSistema();
    return {
        usuario: {id: me.id, nome: me.name, email: me.email, emailConfirmado, emailPendente: me.email_pendente || null, celular: me.telefone || null},
        escritorios: me.clientes.map((c) => ({
            id: c.escritorio_id,
            clienteId: c.cliente_id,
            nome: c.nome,
            marca: lerMarca(c.marca),
            logo: lerLogo(c.logo),
            liberado: c.liberado,
            telefone: c.telefone || null,
            horario: c.horario_atendimento || null,
        })),
        equipe: me.escritorios.map((e) => ({
            id: e.escritorio_id, nome: e.nome, marca: lerMarca(e.marca), logo: lerLogo(e.logo), papel: e.papel, podeCadastrar: e.pode_cadastrar,
        })),
        daEquipe: me.escritorios.length > 0,
        daAdministracao,
    };
}
