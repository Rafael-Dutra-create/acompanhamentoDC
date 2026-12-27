import {abrirComo, botao, campo, codigoDe, emailsDe, entrar, esperarEmail, expect, linkDo, novoCliente, novoCnpj, novoEmail, novoEscritorio, opcao, SENHA, test, titulo} from "./apoio";

test("escritório se cadastra, confirma o e-mail, entra e continua no Início ao recarregar", async ({page}) => {
    await page.goto("/login");
    await opcao(page, "Sou do escritório").click();
    await page.getByRole("link", {name: "Cadastrar meu escritório"}).click();

    // Não avança com dados faltando.
    await botao(page, "Continuar").click();
    await expect(page.getByText("Digite um CPF ou CNPJ completo.")).toBeVisible();

    await campo(page, "Nome do escritório").fill("Moura Advocacia");
    await campo(page, "CNPJ ou CPF").fill(novoCnpj());
    await campo(page, "Telefone").fill("(21) 3555-0100");
    await campo(page, "E-mail para receber documentos").fill(novoEmail("documentos"));
    await botao(page, "Continuar").click();

    await campo(page, "Nome completo").fill("Dora Moura");
    const email = novoEmail("dora");
    await campo(page, "E-mail para entrar").fill(email);
    await campo(page, "Celular").fill("(21) 95555-0101");
    await campo(page, "Crie uma senha").fill(SENHA);
    await campo(page, "Repita a senha").fill(SENHA);
    await botao(page, "Continuar").click();

    await page.getByRole("radiogroup", {name: "Cor do escritório"}).getByRole("radio").first().click();
    await botao(page, "Criar escritório").click();
    await expect(titulo(page, "Tudo certo, Moura Advocacia já pode usar")).toBeVisible();
    await botao(page, "Entrar no escritório").click();

    // O código já saiu no cadastro. Abrir a tela não manda outro.
    await expect(titulo(page, "Confirme seu e-mail")).toBeVisible();
    await campo(page, "Código").fill(await codigoDe(email));
    expect(await emailsDe(email)).toHaveLength(1);
    await botao(page, "Confirmar e-mail").click();
    await expect(titulo(page, /Olá, Dora/)).toBeVisible();
    await expect(page).toHaveURL(/\/advogado$/);
    await page.reload();
    await expect(titulo(page, /Olá, Dora/)).toBeVisible();
    await expect(page).toHaveURL(/\/advogado$/);
});

test("login recusa senha errada e perfil errado, e sair encerra a sessão", async ({page}) => {
    const e = await novoEscritorio();
    await page.goto("/login");
    await entrar(page, "Sou do escritório", e.email, "senha-errada");
    await expect(page.getByText(/senha/i).filter({hasText: /inválid|incorret/i})).toBeVisible();

    await entrar(page, "Sou cliente", e.email, SENHA);
    await expect(page.getByText(/Esta conta é da equipe de um escritório/)).toBeVisible();

    await entrar(page, "Sou do escritório", e.email, SENHA);
    await expect(titulo(page, /Olá, Ana/)).toBeVisible();

    await page.goto("/advogado/escritorio");
    await botao(page, "Sair").click();
    await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
    await page.goto("/advogado");
    await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
});

test("quem esqueceu a senha cria outra pelo e-mail, e o link só vale uma vez", async ({page}) => {
    const e = await novoEscritorio();
    await page.goto("/login");
    await page.getByRole("link", {name: "Esqueci a senha"}).click();
    await campo(page, "E-mail").last().fill(e.email);
    await botao(page, "Enviar link").click();
    await expect(titulo(page, "Confira seu e-mail")).toBeVisible();

    const link = linkDo(await esperarEmail(e.email));
    const trocar = async () => {
        await page.goto(link);
        await campo(page, "Crie uma nova senha").fill("outra-senha-2");
        await campo(page, "Repita a senha").fill("outra-senha-2");
        await botao(page, "Salvar nova senha").click();
    };
    await trocar();
    await expect(titulo(page, "Senha alterada")).toBeVisible();
    await botao(page, "Entrar").click();
    await entrar(page, "Sou do escritório", e.email, "outra-senha-2");
    await expect(titulo(page, /Olá, Ana/)).toBeVisible();

    await trocar();
    await expect(titulo(page, "Este link não vale mais")).toBeVisible();
});

test("sessão vencida se renova sozinha; sem renovação, volta para a entrada", async ({page}) => {
    const e = await novoEscritorio();
    await abrirComo(page, {...e, token: "vencido"}, "/advogado");
    await expect(titulo(page, /Olá, Ana/)).toBeVisible();
    const guardada = await page.evaluate(() => JSON.parse(localStorage.getItem("acompanhamentodc.sessao")!));
    expect(guardada.token).not.toBe("vencido");
    expect(guardada.refresh_token).not.toBe(e.refresh_token);

    await abrirComo(page, {...e, token: "vencido", refresh_token: "vencido"}, "/advogado");
    await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("acompanhamentodc.sessao"))).toBeNull();
});

test("sem o servidor, a tela avisa e volta a funcionar ao tentar de novo", async ({page}) => {
    const e = await novoEscritorio();
    await novoCliente(e);
    await abrirComo(page, e, "/advogado");
    await expect(titulo(page, /Olá, Ana/)).toBeVisible();
    await page.route("**/escritorios/*/clientes*", (rota) => rota.abort());
    await page.getByRole("tab", {name: /Clientes/}).click();
    await expect(page.getByText(/Não conseguimos falar com o servidor/)).toBeVisible();
    await page.unroute("**/escritorios/*/clientes*");
    await botao(page, "Tentar de novo").click();
    await expect(page.getByText("Bruno Alves")).toBeVisible();

    // Também logo na abertura, sem perder a sessão.
    await page.route("**/api/v1/me", (rota) => rota.abort());
    await page.reload();
    await expect(botao(page, "Tentar de novo")).toBeVisible();
    await page.unroute("**/api/v1/me");
    await botao(page, "Tentar de novo").click();
    await expect(page.getByText("Bruno Alves")).toBeVisible();
});

test("duas abas abertas não derrubam a sessão uma da outra quando o acesso vence", async ({page, context}) => {
    const e = await novoEscritorio();
    await novoCliente(e);
    const outra = await context.newPage();
    const abas = [page, outra];
    await abrirComo(page, e, "/advogado");
    await outra.goto("/advogado");
    for (const aba of abas) await expect(titulo(aba, /Olá, Ana/)).toBeVisible();

    let renovacoes = 0;
    context.on("request", (r) => {
        if (r.method() === "POST" && r.url().endsWith("/auth/refresh")) renovacoes++;
    });
    // O acesso vence nas duas, uma depois da outra: a segunda ainda tem na memória o que a primeira já trocou.
    for (const aba of abas) {
        await aba.route("**/escritorios/*/clientes*", (rota) => rota.fulfill({status: 401, headers: {"access-control-allow-origin": "*"}, json: {error: "sessão expirada"}}), {times: 1});
        await aba.getByRole("tab", {name: /Clientes/}).click();
        await expect(aba.getByText("Bruno Alves")).toBeVisible();
    }
    expect(renovacoes).toBe(1);
    for (const aba of abas) {
        await aba.reload();
        await expect(aba.getByText("Bruno Alves")).toBeVisible();
    }
});

test("no celular, o botão Sair está na primeira tela do escritório e do cliente", async ({page}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    for (const [conta, rota, ola] of [[e, "/advogado", "Olá, Ana"], [cliente, "/cliente/processos", "Olá, Bruno"]] as const) {
        await abrirComo(page, conta, rota);
        await expect(titulo(page, ola)).toBeVisible();
        await expect(page.getByText("Sair", {exact: true})).toBeInViewport();
        await botao(page, "Sair").click();
        await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
        await page.goto(rota);
        await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
    }
});
