import type {Browser, Page} from "@playwright/test";
import {crc32, deflateSync} from "node:zlib";
import {abrirComo, api, botao, campo, expect, novoCliente, novoEscritorio, novoProcesso, outroAparelho, test} from "./apoio";

/** PNG de uma cor só. */
function png(largura: number, altura: number): Buffer {
    const bloco = (tipo: string, dados: Buffer) => {
        const corpo = Buffer.concat([Buffer.from(tipo), dados]);
        const tamanho = Buffer.alloc(4);
        const soma = Buffer.alloc(4);
        tamanho.writeUInt32BE(dados.length);
        soma.writeUInt32BE(crc32(corpo));
        return Buffer.concat([tamanho, corpo, soma]);
    };
    const inicio = Buffer.alloc(13);
    inicio.writeUInt32BE(largura, 0);
    inicio.writeUInt32BE(altura, 4);
    inicio.set([8, 2], 8);
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco("IHDR", inicio),
        bloco("IDAT", deflateSync(Buffer.concat(Array.from({length: altura}, () => Buffer.concat([Buffer.alloc(1), Buffer.alloc(largura * 3, 90)]))))), bloco("IEND", Buffer.alloc(0)),
    ]);
}

/** Escritório e cliente com a mesma conversa aberta, cada um no seu aparelho. */
async function conversar(page: Page, browser: Browser) {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    const doCliente = await outroAparelho(browser);
    await Promise.all([
        abrirComo(page, e, `/advogado/conversa?cliente=${cliente.id}&processo=${id}`),
        abrirComo(doCliente, cliente, `/cliente/conversa?processo=${id}`),
    ]);
    await expect(page.getByText("Comece a conversa.")).toBeVisible();
    await expect(doCliente.getByText("Escreva sua dúvida.")).toBeVisible();
    return doCliente;
}

async function escrever(page: Page, texto: string) {
    await campo(page, "Mensagem").fill(texto);
    await botao(page, "Enviar").click();
}

test("mensagens chegam na hora nos dois lados e continuam lá depois", async ({page, browser}) => {
    const doCliente = await conversar(page, browser);
    await escrever(doCliente, "Quando é a audiência?");
    await expect(page.getByText("Quando é a audiência?")).toBeVisible();
    await escrever(page, "Dia 12, às 14h.");
    await expect(doCliente.getByText("Dia 12, às 14h.")).toBeVisible();

    await doCliente.reload();
    await expect(doCliente.getByText("Quando é a audiência?")).toHaveCount(1);
    await expect(doCliente.getByText("Dia 12, às 14h.")).toHaveCount(1);
});

test("mensagem escrita sem internet avisa e vai quando a pessoa tenta de novo", async ({page, browser}) => {
    const doCliente = await conversar(page, browser);
    await doCliente.context().setOffline(true);
    await escrever(doCliente, "Mandei sem sinal");
    await expect(doCliente.getByText(/Não enviada/)).toBeVisible();
    await expect(page.getByText("Mandei sem sinal")).toHaveCount(0);
    await doCliente.context().setOffline(false);
    // Pode ir sozinha quando a conexão volta, ou no toque.
    const denovo = doCliente.getByRole("button", {name: /tentar de novo/i});
    await denovo.click({timeout: 3000}).catch(() => undefined);
    await expect(page.getByText("Mandei sem sinal")).toHaveCount(1);
});

test("foto chega e abre do outro lado", async ({page, browser}) => {
    const doCliente = await conversar(page, browser);
    await botao(doCliente, "Enviar foto ou arquivo").click();
    const [seletor] = await Promise.all([doCliente.waitForEvent("filechooser"), botao(doCliente, "Galeria").click()]);
    await seletor.setFiles({name: "foto.png", mimeType: "image/png", buffer: png(40, 30)});

    await botao(page, "Abrir foto").click();
    const foto = page.getByRole("dialog").locator("img").first();
    await expect.poll(() => foto.evaluate((i: HTMLImageElement) => i.naturalWidth), {message: "a foto carregou"}).toBe(40);
    await botao(page, "Fechar foto").click();
});

test("as telas só falam com o site e a API, e sair não deixa nada no navegador", async ({page}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    const servidores = new Set<string>();
    page.on("request", (r) => {
        const {protocol, hostname} = new URL(r.url());
        if (protocol.startsWith("http")) servidores.add(hostname);
    });
    page.on("websocket", (s) => servidores.add(new URL(s.url()).hostname));

    await page.goto("/login");
    await expect(botao(page, "Entrar")).toBeVisible();
    await abrirComo(page, cliente, `/cliente/conversa?processo=${id}`);
    await escrever(page, "Texto que não pode sobrar.");
    await botao(page, "Enviar foto ou arquivo").click();
    const [seletor] = await Promise.all([page.waitForEvent("filechooser"), botao(page, "Galeria").click()]);
    await seletor.setFiles({name: "foto.png", mimeType: "image/png", buffer: png(40, 30)});
    await expect(botao(page, "Abrir foto")).toBeVisible();
    await page.goto("/cliente/processos");
    await expect(page.getByText("Reclamação trabalhista").first()).toBeVisible();

    const guardado = () => page.evaluate(async () => ({
        local: Object.keys(localStorage), aba: Object.keys(sessionStorage), cookies: document.cookie,
        bancos: (await indexedDB.databases()).map((b) => b.name), caches: "caches" in window ? await caches.keys() : [],
    }));
    const vazio = {aba: [], cookies: "", bancos: [], caches: []};
    expect(await guardado()).toEqual({...vazio, local: ["acompanhamentodc.sessao"]});
    await page.goto("/cliente/perfil");
    await botao(page, "Sair").click();
    await expect(botao(page, "Entrar")).toBeVisible();
    expect(await guardado()).toEqual({...vazio, local: []});
    // O site da tela de testes e a API.
    expect([...servidores].filter((s) => s !== new URL(page.url()).hostname && s !== "api")).toEqual([]);
});

test("áudio gravado chega e toca do outro lado", async ({page, browser}) => {
    const doCliente = await conversar(page, browser);
    await botao(doCliente, "Gravar áudio").click();
    await expect(doCliente.getByText("0:02")).toBeVisible();
    await botao(doCliente, "Enviar áudio").click();

    await botao(page, "Ouvir áudio").click();
    await expect(botao(page, "Pausar áudio")).toBeVisible();
});

test("dá para responder a uma mensagem e apagar só a própria", async ({page, browser}) => {
    const doCliente = await conversar(page, browser);
    await escrever(doCliente, "Levo testemunha?");
    await page.getByText("Levo testemunha?").click({delay: 900});
    await expect(botao(page, "Apagar")).toHaveCount(0);
    await botao(page, "Responder").click();
    await expect(page.getByText("Resposta a Bruno Alves")).toBeVisible();
    await escrever(page, "Sim, duas pessoas.");
    await expect(doCliente.getByText("Sim, duas pessoas.")).toBeVisible();
    await expect(doCliente.getByText("Levo testemunha?")).toHaveCount(2);
    await expect(doCliente.getByText("Lida")).toBeVisible();

    await page.getByText("Sim, duas pessoas.").click({delay: 900});
    await botao(page, "Apagar").click();
    await expect(doCliente.getByText("Mensagem apagada")).toBeVisible();
    await expect(doCliente.getByText("Sim, duas pessoas.")).toHaveCount(0);
});

test("a conversa longa abre no fim e busca as antigas ao subir", async ({page}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    const conversa = await api("POST", "/conversas", cliente.token, {cliente_id: cliente.id, processo_id: id});
    for (let i = 1; i <= 60; i++) await api("POST", `/conversas/${conversa.id}/mensagens`, cliente.token, {client_msg_id: crypto.randomUUID(), tipo: "texto", texto: `Mensagem número ${i}.`});
    await abrirComo(page, e, `/advogado/conversa?id=${conversa.id}`);
    await expect(page.getByText("Mensagem número 60.")).toBeInViewport();
    await expect(page.getByText("Mensagem número 1.")).toHaveCount(0);
    await page.getByText("Mensagem número 60.").hover();
    await expect(async () => {
        await page.mouse.wheel(0, -4000);
        await expect(page.getByText("Mensagem número 1.")).toBeInViewport({timeout: 500});
    }).toPass({timeout: 15_000});
    await expect(page.getByText("Mensagem número 1.")).toHaveCount(1);
});

test("a conversa geral, sem processo, chega ao cliente", async ({page, browser}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    await abrirComo(page, e, `/advogado/cliente/${cliente.id}`);
    await botao(page, "Conversar").click();
    await expect(page.getByText("Conversa geral")).toBeVisible();
    await escrever(page, "Bem-vindo ao escritório.");
    const doCliente = await outroAparelho(browser);
    await abrirComo(doCliente, cliente, "/cliente/processos");
    await doCliente.getByRole("button", {name: /Bem-vindo ao escritório/}).click();
    await escrever(doCliente, "Obrigado!");
    await expect(page.getByText("Obrigado!")).toBeVisible();
});
