import {abrirComo, acessoNovo, api, botao, campo, convidarEscritorio, dadosDoEscritorio, escolherCorECriar, esperarEmail, expect, linkDo, mudarCadastro, novaAdministracao, novoCnpj, novoEmail, novoEscritorio, opcao, SENHA, test, titulo} from "./apoio";

// A chave é do sistema inteiro: um teste por vez, depois de todos os outros.
test.describe.configure({mode: "serial"});
test.beforeEach(() => mudarCadastro(true));
test.afterAll(() => mudarCadastro(true));

const TAMANHOS = [{width: 412, height: 915}, {width: 1440, height: 900}];
const FECHADO = "Acesso apenas por convite";

test("a administração fecha o cadastro, e só abre de novo depois de confirmar", async ({page}) => {
    await abrirComo(page, await novaAdministracao(), "/sistema");
    await page.getByRole("tab", {name: /Cadastro/}).click();
    await expect(opcao(page, "Aberto")).toBeChecked();
    await opcao(page, "Fechado").click();
    await expect(page.getByText(/Só cria um escritório quem recebe um convite seu/)).toBeVisible();
    expect(await api("GET", "/cadastro")).toEqual({aberto: false});

    await opcao(page, "Aberto").click();
    await expect(page.getByText("Qualquer pessoa poderá criar um escritório.")).toBeVisible();
    await botao(page, "Voltar").click();
    await expect(opcao(page, "Fechado")).toBeChecked();
    expect(await api("GET", "/cadastro")).toEqual({aberto: false});
    await opcao(page, "Aberto").click();
    await botao(page, "Sim, abrir").click();
    await expect(opcao(page, "Aberto")).toBeChecked();
    expect(await api("GET", "/cadastro")).toEqual({aberto: true});
});

test("fechado, a entrada só tem o login, e os cadastros não abrem nem pelo endereço", async ({page}) => {
    const e = await novoEscritorio();
    await mudarCadastro(false);
    for (const tamanho of TAMANHOS) {
        await page.setViewportSize(tamanho);
        await page.goto("/login");
        for (const perfil of ["Sou cliente", "Sou do escritório"]) {
            await opcao(page, perfil).click();
            await expect(page.getByText(FECHADO)).toBeVisible();
            await expect(page.getByRole("link", {name: /Cadastrar|Recebi um convite/})).toHaveCount(0);
        }
        for (const rota of ["/escritorio", "/register"]) {
            await page.goto(rota);
            await expect(titulo(page, FECHADO)).toBeVisible();
            await expect(page.getByRole("textbox")).toHaveCount(0);
        }
        await botao(page, "Ir para a entrada").click();
        await expect(botao(page, "Entrar")).toBeVisible();
    }
    // Quem já tem conta continua entrando.
    await opcao(page, "Sou do escritório").click();
    await campo(page, "E-mail").fill(e.email);
    await campo(page, "Senha").fill(SENHA);
    await botao(page, "Entrar").click();
    await expect(titulo(page, "Olá, Ana")).toBeVisible();

    const conta = {name: "Sem Convite", email: novoEmail("x"), password: SENHA, telefone: ""};
    await expect(api("POST", "/auth/register", undefined, conta)).rejects.toThrow("cadastro_fechado");
    const escritorio = {nome: "Sem Convite", documento: novoCnpj(), telefone: "(21) 3555-0100", email_documentos: conta.email, marca: "rubi"};
    await expect(api("POST", "/cadastro/escritorio", undefined, {escritorio, responsavel: conta})).rejects.toThrow("cadastro_fechado");
});

test("aberto, a entrada oferece os cadastros; sem resposta, vale como fechado", async ({page}) => {
    for (const tamanho of TAMANHOS) {
        await page.setViewportSize(tamanho);
        await page.goto("/login");
        await expect(page.getByRole("link", {name: "Recebi um convite do escritório"})).toBeVisible();
        await opcao(page, "Sou do escritório").click();
        await expect(page.getByText(FECHADO)).toHaveCount(0);
        await page.getByRole("link", {name: "Cadastrar meu escritório"}).click();
        await expect(titulo(page, "Dados do escritório")).toBeVisible();

        await page.route("**/api/v1/cadastro", (r) => r.abort());
        await page.goto("/login");
        await expect(page.getByText(FECHADO)).toBeVisible();
        await page.goto("/escritorio");
        await expect(titulo(page, FECHADO)).toBeVisible();
        await page.unroute("**/api/v1/cadastro");
    }
});

test("se fecha enquanto alguém preenche o cadastro, a pessoa é avisada", async ({page}) => {
    await page.goto("/escritorio");
    await dadosDoEscritorio(page, "Moura Advocacia");
    await campo(page, "E-mail para entrar").fill(novoEmail("dora"));
    await acessoNovo(page, "Dora Moura");
    await mudarCadastro(false);
    await escolherCorECriar(page);
    await expect(titulo(page, FECHADO)).toBeVisible();
});

test("fechado, os três convites continuam criando conta: escritório, equipe e cliente", async ({page}) => {
    const adm = await novaAdministracao();
    await mudarCadastro(false);
    const dona = novoEmail("dora");
    await page.goto((await convidarEscritorio(adm, dona, true)).link);
    await dadosDoEscritorio(page, "Moura Advocacia");
    await acessoNovo(page, "Dora Moura");
    await escolherCorECriar(page);
    await expect(titulo(page, "Olá, Dora")).toBeVisible();

    const {token} = await api("POST", "/auth/login", undefined, {email: dona, password: SENHA});
    const {escritorios: [{escritorio_id: id}]} = await api("GET", "/me", token);
    const [daEquipe, doCliente] = [novoEmail("caio"), novoEmail("bia")];
    await api("POST", `/escritorios/${id}/convites`, token, {email: daEquipe, papel: "advogado"});
    const cliente = await api("POST", `/escritorios/${id}/clientes`, token, {nome: "Bia Souza", email: doCliente});
    await api("POST", `/escritorios/${id}/convites`, token, {cliente_id: cliente.id});

    for (const [email, nome] of [[daEquipe, "Caio Prado"], [doCliente, "Bia Souza"]]) {
        await page.goto("/favicon.ico");
        await page.evaluate(() => localStorage.clear());
        await page.goto(linkDo(await esperarEmail(email)));
        await expect(page.getByText(email)).toBeVisible();
        await campo(page, "Nome completo").fill(nome);
        await campo(page, "Crie uma senha").fill(SENHA);
        await campo(page, "Repita a senha").fill(SENHA);
        await botao(page, "Criar conta").click();
        await expect(titulo(page, `Olá, ${nome.split(" ")[0]}`)).toBeVisible();
    }
});
