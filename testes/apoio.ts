import {test as base, expect, Browser, BrowserContext, Page} from "@playwright/test";
import {execFile} from "node:child_process";
import {randomInt, randomUUID} from "node:crypto";
import {promisify} from "node:util";

const API = "http://api:8080/api/v1";
const FALSOS = "http://api:9000";
export const SENHA = "senha-de-teste-1";

let erros: string[] = [];
const vigiar = (contexto: BrowserContext) => contexto.on("weberror", (e) => erros.push(`${e.page()?.url()}: ${e.error()}`));
let outros: BrowserContext[] = [];

/** Reprova o teste se alguma tela quebrar, mesmo que o resto pareça certo. */
export const test = base.extend<{semErros: void}>({
    semErros: [async ({context}, usar) => {
        erros = [];
        outros = [];
        vigiar(context);
        await usar();
        await Promise.all(outros.map((c) => c.close()));
        expect(erros, "erros de JavaScript na tela").toEqual([]);
    }, {auto: true}],
});
export {expect};

// ------------------------------------------------------------ API e servidores

export interface Conta {
    email: string;
    nome: string;
    token: string;
    refresh_token: string;
}

export interface Escritorio extends Conta {
    id: number;
    escritorio: string;
    emailDocumentos: string;
}

export async function api<T = any>(metodo: string, rota: string, token?: string, corpo?: unknown): Promise<T> {
    const r = await fetch(API + rota, {
        method: metodo,
        headers: {
            "Content-Type": "application/json",
            "X-Forwarded-For": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`,
            ...(token && {Authorization: `Bearer ${token}`}),
        },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const texto = await r.text();
    if (!r.ok) throw new Error(`${metodo} ${rota}: ${r.status} ${texto}`);
    return texto ? JSON.parse(texto) : undefined as T;
}

async function falsos<T = any>(rota: string, corpo?: unknown): Promise<T> {
    const r = await fetch(`${FALSOS}/controle/${rota}`, corpo ? {method: "POST", body: JSON.stringify(corpo)} : undefined);
    if (!r.ok) throw new Error(`${rota}: ${await r.text()}`);
    return r.json();
}

export const pagar = (id: string) => falsos("pagar", {id});
export const estornar = (id: string) => falsos("estornar", {id});
export const recusarEmail = (para: string, recusar: boolean) => falsos("recusar", {para, recusar});
export const noAsaas = (id: string) => falsos(`item?id=${encodeURIComponent(id)}`);

export interface Email {
    assunto: string;
    texto: string;
    html: string;
    anexos: {nome: string; tamanho: number}[];
}

export const emailsDe = (para: string) => falsos<Email[]>(`emails?para=${encodeURIComponent(para)}`);

/** Espera o e-mail chegar e devolve o último. */
export async function esperarEmail(para: string, quantos = 1): Promise<Email> {
    await expect.poll(async () => (await emailsDe(para)).length, {message: `e-mail para ${para}`}).toBeGreaterThanOrEqual(quantos);
    return (await emailsDe(para)).at(-1)!;
}

export function linkDo(email: Email): string {
    const link = /http:\/\/localhost:8081\S+/.exec(email.texto)?.[0];
    if (!link) throw new Error(`e-mail sem link: ${email.texto}`);
    return link;
}

/** O código que chegou por e-mail. */
export async function codigoDe(email: string, quantos = 1): Promise<string> {
    const codigo = /\b\d{6}\b/.exec((await esperarEmail(email, quantos)).texto)?.[0];
    if (!codigo) throw new Error("e-mail sem código");
    return codigo;
}

export const outroCodigo = (codigo: string) => (codigo === "111111" ? "222222" : "111111");

/** Só para o que o app não faz, como passar o tempo. Os valores vêm do próprio teste. */
export async function sql(comando: string): Promise<string> {
    const {stdout} = await promisify(execFile)("psql", ["-v", "ON_ERROR_STOP=1", "-qAtc", comando]);
    return stdout.trim();
}

/** Os avisos por e-mail esperam alguns minutos. Isto pula a espera dos que são deste escritório. */
export const adiantarAvisos = (escritorioId: number) => sql(`
    UPDATE emails_pendentes SET enviar_em = NOW() WHERE enviar_em IS NOT NULL
        AND processo_id IN (SELECT id FROM processos WHERE escritorio_id = ${Number(escritorioId)});
    UPDATE mensagens SET avisar_em = NOW() WHERE avisar_em > NOW()
        AND conversa_id IN (SELECT id FROM conversas WHERE escritorio_id = ${Number(escritorioId)})`);

/** Faz de conta que o período pago acabou há alguns dias. */
export const vencerHa = (escritorioId: number, dias: number) => sql(`
    UPDATE cobrancas SET periodo_de = NOW() - INTERVAL '1 year', periodo_ate = fim_do_dia(dia_local(NOW()) - ${Number(dias)})
        WHERE escritorio_id = ${Number(escritorioId)} AND situacao = 'paga';
    UPDATE assinaturas SET teste_ate = NOW() - INTERVAL '300 days', pago_ate = fim_do_dia(dia_local(NOW()) - ${Number(dias)})
        WHERE escritorio_id = ${Number(escritorioId)}`);

export const referencia = (escritorioId: number, situacao: string) =>
    sql(`SELECT referencia FROM cobrancas WHERE escritorio_id = ${Number(escritorioId)} AND situacao = '${situacao}' ORDER BY id DESC LIMIT 1`);

// --------------------------------------------------------------------- Pessoas

export const novoEmail = (quem: string) => `${quem}.${randomUUID().slice(0, 8)}@exemplo.com`;

export function novoCnpj(): string {
    const d = Array.from({length: 8}, () => randomInt(10)).concat(0, 0, 0, 1);
    for (const pesos of [[5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]]) {
        const resto = pesos.reduce((s, p, i) => s + p * d[i], 0) % 11;
        d.push(resto < 2 ? 0 : 11 - resto);
    }
    return d.join("");
}

/** Poupa os testes de outros assuntos da tela do código. */
const confirmar = (email: string) => sql(`UPDATE users SET email_confirmado_em = NOW() WHERE email = '${email}'`);

export async function novoEscritorio(nome = "Lima Advogados"): Promise<Escritorio> {
    const e = await escritorioSemConfirmar(nome);
    await confirmar(e.email);
    return e;
}

/** Como fica logo após o cadastro: falta confirmar o e-mail, e nenhum código foi enviado. */
export async function escritorioSemConfirmar(nome = "Lima Advogados"): Promise<Escritorio> {
    const email = novoEmail("ana");
    const emailDocumentos = novoEmail("documentos");
    const r = await api("POST", "/cadastro/escritorio", undefined, {
        escritorio: {nome, documento: novoCnpj(), telefone: "(21) 3555-0100", email_documentos: emailDocumentos, marca: "petroleo"},
        responsavel: {name: "Ana Lima", email, password: SENHA, telefone: "(21) 95555-0101", oab: "RJ 123456"},
    });
    return {id: r.escritorio.id, escritorio: nome, email, emailDocumentos, nome: "Ana Lima", token: r.token, refresh_token: r.refresh_token};
}

const novaConta = (name: string, email: string) => api("POST", "/auth/register", undefined, {name, email, password: SENHA, telefone: "(21) 95555-0202"});
const aceitarConvite = async (email: string, token: string, quantos = 1) =>
    api("POST", `/convites/${linkDo(await esperarEmail(email, quantos)).split("/").at(-1)}/aceitar`, token);

/** Cliente já com conta, ligado ao escritório pelo convite que recebeu por e-mail. */
export async function novoCliente(e: Escritorio, nome = "Bruno Alves"): Promise<Conta & {id: number}> {
    const email = novoEmail("cliente");
    const {id} = await api("POST", `/escritorios/${e.id}/clientes`, e.token, {nome, email});
    await api("POST", `/escritorios/${e.id}/convites`, e.token, {cliente_id: id});
    const conta = await novaConta(nome, email);
    await aceitarConvite(email, conta.token);
    return {id, email, nome, token: conta.token, refresh_token: conta.refresh_token};
}

/** Alguém da equipe, também por convite. `quem`: o nome, ou uma conta que já existe. */
export async function novoMembro(e: Escritorio, papel: "admin" | "advogado" | "assistente", quem: string | Conta): Promise<Conta> {
    const email = typeof quem === "string" ? novoEmail("equipe") : quem.email;
    const antes = (await emailsDe(email)).length;
    await api("POST", `/escritorios/${e.id}/convites`, e.token, {email, papel});
    const conta: Conta = typeof quem === "string" ? {...await novaConta(quem, email), email, nome: quem} : quem;
    await aceitarConvite(email, conta.token, antes + 1);
    return conta;
}

/** Conta que administra o sistema inteiro. Só um comando no servidor dá essa permissão, então o teste faz igual, no banco. */
export async function novaAdministracao(): Promise<Conta> {
    const email = novoEmail("sistema");
    const conta = await novaConta("Sônia Reis", email);
    await confirmar(email);
    await sql(`UPDATE users SET admin_plataforma = TRUE WHERE email = '${email}'`);
    return {email, nome: "Sônia Reis", token: conta.token, refresh_token: conta.refresh_token};
}

export const novoProcesso = (e: Escritorio, clienteId: number, titulo = "Reclamação trabalhista"): Promise<{id: number}> =>
    api("POST", `/escritorios/${e.id}/processos`, e.token, {titulo, area: "Trabalhista", cliente_ids: [clienteId]});

// ----------------------------------------------------------------------- Telas

/** Abre uma tela já com a sessão da pessoa, sem passar pelo login. */
export async function abrirComo(page: Page, conta: Conta, rota: string) {
    // Um arquivo do site, sem as telas: elas poderiam ler e renovar a sessão no meio da troca.
    await page.goto("/favicon.ico");
    await page.evaluate((s) => localStorage.setItem("acompanhamentodc.sessao", s), JSON.stringify({token: conta.token, refresh_token: conta.refresh_token}));
    await page.goto(rota);
}

/** Outra pessoa, em outro aparelho. */
export async function outroAparelho(browser: Browser): Promise<Page> {
    const contexto = await browser.newContext();
    vigiar(contexto);
    outros.push(contexto);
    return contexto.newPage();
}

/** O ícone é uma letra de fonte especial, e entra no nome antes do texto. */
const comIcone = (nome: string, fim = "") => new RegExp(`^[\\p{Co}\\s]*${nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${fim}`, "u");
export const botao = (page: Page, nome: string) => page.getByRole("button", {name: comIcone(nome, "$")});
/** Aceita só o começo, porque algumas opções trazem o preço junto. */
export const opcao = (page: Page, nome: string) => page.getByRole("radio", {name: comIcone(nome)});
export const titulo = (page: Page, nome: string | RegExp) => page.getByRole("heading", {name: nome});
export const campo = (page: Page, rotulo: string) => page.getByRole("textbox", {name: rotulo, exact: true});

export async function entrar(page: Page, perfil: "Sou cliente" | "Sou do escritório", email: string, senha: string) {
    await opcao(page, perfil).click();
    await campo(page, "E-mail").fill(email);
    await campo(page, "Senha").fill(senha);
    await botao(page, "Entrar").click();
}

// ------------------------------------------------------------------- Cadastro

/** A chave do sistema inteiro. Só fechado.spec.ts fecha. */
export const mudarCadastro = async (aberto: boolean) => {
    await sql(`UPDATE configuracoes SET cadastro_aberto = ${aberto}`);
    expect(await api("GET", "/cadastro")).toEqual({aberto});
};

/** O link que a administração do sistema mandou por e-mail para alguém criar um escritório. */
export async function convidarEscritorio(adm: Conta, email: string, cortesia = false): Promise<{id: number; link: string}> {
    const antes = (await emailsDe(email)).length;
    const {id} = await api("POST", "/plataforma/convites", adm.token, {email, cortesia});
    return {id, link: linkDo(await esperarEmail(email, antes + 1))};
}

/** O primeiro passo do cadastro, até o acesso. */
export async function dadosDoEscritorio(page: Page, nome: string) {
    await campo(page, "Nome do escritório").fill(nome);
    await campo(page, "CNPJ ou CPF").fill(novoCnpj());
    await campo(page, "Telefone").fill("(21) 3555-0100");
    await campo(page, "E-mail para receber documentos").fill(novoEmail("documentos"));
    await botao(page, "Continuar").click();
    await expect(titulo(page, "Seu acesso")).toBeVisible();
}

/** Os outros passos, para quem ainda não tem conta. */
export async function acessoNovo(page: Page, nome: string) {
    await campo(page, "Nome completo").fill(nome);
    await campo(page, "Celular").fill("(21) 95555-0101");
    await campo(page, "Crie uma senha").fill(SENHA);
    await campo(page, "Repita a senha").fill(SENHA);
    await botao(page, "Continuar").click();
}

export async function escolherCorECriar(page: Page) {
    await page.getByRole("radiogroup", {name: "Cor do escritório"}).getByRole("radio").first().click();
    await botao(page, "Criar escritório").click();
}
