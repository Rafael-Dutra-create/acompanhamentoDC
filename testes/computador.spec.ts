import type {Page} from "@playwright/test";
import {abrirComo, api, botao, campo, esperarEmail, expect, novoCliente, novoEmail, novoEscritorio, novoProcesso, opcao, sql, test, titulo} from "./apoio";

test.use({viewport: {width: 1440, height: 900}});

const VERDE = "rgb(31, 91, 58)";
const PETROLEO = "rgb(15, 85, 96)";
const menu = (page: Page) => page.getByRole("navigation", {name: "Principal"});
const item = (page: Page, nome: string) => menu(page).getByRole("link", {name: nome});
const corDoMenu = (page: Page) => menu(page).evaluate((e) => {
    let fundo = "";
    for (let no: Element | null = e; no && (!fundo || fundo === "rgba(0, 0, 0, 0)"); no = no.parentElement) fundo = getComputedStyle(no).backgroundColor;
    return fundo;
});

async function comDuasConversas(page: Page) {
    const e = await novoEscritorio();
    const [bruno, carla] = [await novoCliente(e, "Bruno Alves"), await novoCliente(e, "Carla Reis")];
    for (const [cliente, nome, texto] of [[bruno, "Reclamação trabalhista", "Quando é a audiência?"], [carla, "Inventário da família", "Enviei a certidão."]] as const) {
        const {id} = await novoProcesso(e, cliente.id, nome);
        const conversa = await api("POST", "/conversas", cliente.token, {cliente_id: cliente.id, processo_id: id});
        await api("POST", `/conversas/${conversa.id}/mensagens`, cliente.token, {client_msg_id: crypto.randomUUID(), tipo: "texto", texto});
    }
    await abrirComo(page, e, "/advogado");
    return e;
}

test("no computador, o escritório responde pela lista e a resposta vai para o cliente certo", async ({page}) => {
    await comDuasConversas(page);
    await expect(titulo(page, "2 clientes esperam sua resposta")).toBeVisible();
    await expect(page.getByRole("tab")).toHaveCount(0);

    await item(page, "Conversas, 2 não lidas").click();
    await expect(page.getByText("Escolha uma conversa")).toBeVisible();
    await page.getByRole("button", {name: /Bruno Alves/}).click();
    await expect(titulo(page, "Bruno Alves")).toBeVisible();
    await expect(botao(page, "Abrir processo")).toBeVisible();
    await expect(item(page, "Conversas, 1 não lidas")).toBeVisible();

    // O que foi digitado para um cliente não pode seguir para o outro.
    await campo(page, "Mensagem").fill("Só para o Bruno");
    await page.getByRole("button", {name: /Carla Reis/}).click();
    await expect(titulo(page, "Carla Reis")).toBeVisible();
    await expect(campo(page, "Mensagem")).toHaveValue("");

    await campo(page, "Mensagem").fill("Recebemos,");
    await campo(page, "Mensagem").press("Shift+Enter");
    await campo(page, "Mensagem").pressSequentially("obrigada.");
    await campo(page, "Mensagem").press("Enter");
    await expect(page.getByText(/Recebemos,\s+obrigada\./).last()).toBeVisible();
    await expect(campo(page, "Mensagem")).toHaveValue("");

    await campo(page, "Buscar conversa").fill("inventario");
    await expect(page.getByRole("button", {name: /Bruno Alves/})).toHaveCount(0);

    await item(page, "Clientes").click();
    await expect(item(page, "Clientes")).toHaveAttribute("aria-current", "page");
    await item(page, "Início").click();
    await expect(titulo(page, "1 cliente espera sua resposta")).toBeVisible();
    await item(page, "Conversas").click();
    await expect(page.getByText("Escolha uma conversa")).toBeVisible();
    await page.goBack();
    await expect(titulo(page, "1 cliente espera sua resposta")).toBeVisible();
});

test("o menu acompanha a cor em teste, e só fica com ela depois de salvar", async ({page}) => {
    const e = await novoEscritorio();
    await abrirComo(page, e, "/advogado/escritorio");
    await expect.poll(() => corDoMenu(page)).toBe(PETROLEO);

    await opcao(page, "Verde").click();
    await expect.poll(() => corDoMenu(page)).toBe(VERDE);
    await item(page, "Início").click();
    await expect.poll(() => corDoMenu(page)).toBe(PETROLEO);

    await item(page, "Escritório").click();
    await expect(opcao(page, "Verde")).not.toBeChecked();
    await opcao(page, "Verde").click();
    await botao(page, "Salvar marca").click();
    await expect(botao(page, "Salvar marca")).toBeDisabled();
    await page.reload();
    await expect(opcao(page, "Verde")).toBeChecked();
    await expect.poll(() => corDoMenu(page)).toBe(VERDE);
});

test("em tela estreita, volta o menu de baixo sem perder a conversa", async ({page}) => {
    await comDuasConversas(page);
    await page.getByRole("button", {name: /Bruno Alves/}).click();
    await expect(titulo(page, "Conversas")).toBeVisible();
    await page.setViewportSize({width: 412, height: 900});
    await expect(menu(page)).toHaveCount(0);
    await expect(titulo(page, "Bruno Alves")).toBeVisible();
    await botao(page, "Voltar").click();
    await expect(page.getByRole("tab", {name: /Clientes/})).toBeVisible();
    await page.setViewportSize({width: 1050, height: 760});
    await expect(menu(page)).toBeVisible();
});

test("no computador, o escritório cadastra, publica e pede documentos sem trocar de tela", async ({page}) => {
    const e = await novoEscritorio();
    const [bruno, carla] = [await novoCliente(e, "Bruno Alves"), await novoCliente(e, "Carla Reis")];
    await abrirComo(page, e, "/advogado/clientes");
    const linha = (nome: string) => page.getByRole("button", {name: new RegExp(nome)});
    await linha("Carla Reis").click();
    await expect(page.getByText(`${carla.email}, `).or(page.getByText(carla.email).nth(1)).first()).toBeVisible();

    await botao(page, "Cadastrar cliente").first().click();
    await campo(page, "Nome completo").fill("Davi Nunes");
    await campo(page, "E-mail").fill(novoEmail("davi"));
    await botao(page, "Cadastrar cliente").last().click();
    await expect(page.getByText("Convite enviado")).toBeVisible();
    await expect(linha("Davi Nunes")).toBeVisible();

    // Um processo com dois clientes, de uma vez.
    await linha("Bruno Alves").click();
    await botao(page, "Novo processo").click();
    await campo(page, "Nome do processo").fill("Inventário da família");
    await opcao(page, "Família").click();
    await page.getByRole("button", {name: /Carla Reis/}).click();
    await expect(botao(page, "Tirar Carla Reis")).toBeVisible();
    await botao(page, "Criar processo").click();
    await expect(titulo(page, "Inventário da família")).toBeVisible();
    const id = Number(/processo\/(\d+)/.exec(page.url())![1]);
    expect(await sql(`SELECT COUNT(*) FROM processo_clientes WHERE processo_id = ${id}`)).toBe("2");

    await botao(page, "Novo andamento").click();
    await campo(page, "O que aconteceu").fill("Inventário aberto");
    await campo(page, "Explique em palavras simples").fill("O juiz aceitou o pedido.");
    await botao(page, "Publicar para o cliente").click();
    await expect(page.getByRole("button", {name: /Inventário aberto/})).toBeVisible();
    await expect(botao(page, "Novo andamento")).toBeVisible();

    // O pedido abre e se resolve na própria tela do processo.
    await api("POST", `/processos/${id}/pedidos-documentos`, e.token, {client_pedido_id: crypto.randomUUID(), cliente_id: bruno.id, nomes: ["Certidão de óbito"]});
    await page.getByRole("button", {name: /^Certidão de óbito/}).click();
    await botao(page, "Já recebi").click();
    await expect(page.getByText("Recebido", {exact: true})).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`processo/${id}`));
});

test("no computador, o escritório corrige os próprios dados e o nome muda no menu", async ({page}) => {
    const e = await novoEscritorio();
    await abrirComo(page, e, "/advogado/escritorio");
    await expect(botao(page, "Salvar")).toBeDisabled();
    await campo(page, "Nome do escritório").fill("");
    await botao(page, "Salvar").click();
    await expect(page.getByText("Digite o nome do escritório.")).toBeVisible();
    await campo(page, "Nome do escritório").fill("Lima e Souza");
    await botao(page, "Salvar").click();
    await expect(page.getByText("Dados salvos")).toBeVisible();
    await expect(page.getByText("Lima e Souza").first()).toBeVisible();
    expect((await api("GET", `/escritorios/${e.id}`, e.token)).nome).toBe("Lima e Souza");
});

test("no computador, o cliente anda pelo menu e envia um arquivo arrastado", async ({page}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    await novoProcesso(e, cliente.id);
    await abrirComo(page, cliente, "/cliente/processos");
    await expect(titulo(page, "Olá, Bruno")).toBeVisible();

    // Sem conversa ainda, o menu abre a do processo.
    await item(page, "Conversa").click();
    await campo(page, "Mensagem").fill("Bom dia");
    await campo(page, "Mensagem").press("Enter");
    await expect(page.getByText("Bom dia").last()).toBeVisible();
    await expect(botao(page, "Ver processo").last()).toBeVisible();

    await item(page, "Documentos").click();
    const area = page.getByRole("button", {name: /Arraste os arquivos/});
    const arrastado = await page.evaluateHandle(() => {
        const d = new DataTransfer();
        d.items.add(new File(["%PDF-1.4\ntrailer<</Root 1 0 R>>\n%%EOF\n"], "rg.pdf", {type: "application/pdf"}));
        return d;
    });
    await area.dispatchEvent("drop", {dataTransfer: arrastado});
    await expect(page.getByText("1 arquivo pronto para enviar.")).toBeVisible();
    await botao(page, "Enviar por e-mail").click();
    await expect(titulo(page, "Documentos enviados")).toBeVisible();
    expect((await esperarEmail(e.emailDocumentos)).anexos).toEqual([{nome: "rg.pdf", tamanho: expect.any(Number)}]);

    await item(page, "Meu perfil").click();
    await expect(titulo(page, "Meu escritório")).toBeVisible();
    await item(page, "Meus processos").click();
    await expect(titulo(page, "Olá, Bruno")).toBeVisible();
});

test("no computador, o plano é escolhido e confirmado na mesma tela", async ({page}) => {
    const e = await novoEscritorio();
    await abrirComo(page, e, "/assinatura");
    await expect(item(page, "Escritório")).toHaveAttribute("aria-current", "page");
    await botao(page, "Escolher um plano").click();
    await botao(page, "Ir para o pagamento").click();
    await expect(page.getByText("Escolha um plano para continuar.")).toBeVisible();
    await page.getByRole("radiogroup", {name: "Plano"}).getByRole("radio").first().click();
    await botao(page, "Ir para o pagamento").click();
    await expect(page.getByText("Escolha como quer pagar.")).toBeVisible();
    await opcao(page, "Pix").click();
    await expect(page.getByText("Primeiro vencimento")).toBeVisible();
    await botao(page, "Ir para o pagamento").click();
    await expect(page).toHaveURL(/pagamento/);
});

test("no computador, o botão Sair aparece com nome no menu e encerra a sessão", async ({page}) => {
    await abrirComo(page, await novoEscritorio(), "/advogado");
    await expect(titulo(page, "Olá, Ana")).toBeVisible();
    await expect(page.getByText("Sair", {exact: true})).toBeVisible();
    await botao(page, "Sair").click();
    await expect(titulo(page, "Entrar")).toBeVisible();
    await page.goto("/advogado");
    await expect(titulo(page, "Entrar")).toBeVisible();
});
