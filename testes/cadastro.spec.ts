import {abrirComo, acessoNovo, api, botao, campo, convidarEscritorio, dadosDoEscritorio, emailsDe, escolherCorECriar, esperarEmail, expect, linkDo, novaAdministracao, novoCliente, novoEmail, novoEscritorio, outroAparelho, recusarEmail, SENHA, sql, test, titulo} from "./apoio";

const CELULAR = {width: 412, height: 915};
const COMPUTADOR = {width: 1440, height: 900};
const NAO_VALE = "Este convite não vale mais";

for (const [onde, tamanho] of [["celular", CELULAR], ["computador", COMPUTADOR]] as const) {
    test(`no ${onde}, o convite com cortesia vai da administração até o escritório pronto, sem código e sem planos`, async ({page, browser}) => {
        const adm = await novaAdministracao();
        const email = novoEmail("dora");
        await page.setViewportSize(tamanho);
        await abrirComo(page, adm, "/sistema/cadastro");
        await botao(page, "Convidar escritório").click();
        await botao(page, "Enviar convite").click();
        await expect(page.getByText("Digite um e-mail válido.")).toBeVisible();
        await campo(page, "E-mail").fill(email);
        await page.getByRole("switch", {name: "Cortesia: usar sem pagar"}).click();
        await botao(page, "Enviar convite").click();
        await expect(page.getByText(`Convite enviado para ${email}.`)).toBeVisible();
        await expect(botao(page, `Reenviar convite para ${email}`)).toBeVisible();

        const dela = await outroAparelho(browser);
        await dela.setViewportSize(tamanho);
        await dela.goto(linkDo(await esperarEmail(email)));
        await expect(dela.getByText(/Passo 1 de 3/)).toBeVisible();
        await dadosDoEscritorio(dela, "Moura Advocacia");
        // O e-mail é o do convite, e não dá para trocar.
        await expect(dela.getByText(email, {exact: true})).toBeVisible();
        await expect(campo(dela, "E-mail para entrar")).toHaveCount(0);
        await acessoNovo(dela, "Dora Moura");
        await expect(dela.getByText(/14 dias|plano|cartão/i)).toHaveCount(0);
        await expect(dela.getByText("Você vai usar o sistema sem pagar.")).toBeVisible();
        await escolherCorECriar(dela);
        await expect(titulo(dela, "Olá, Dora")).toBeVisible();
        // Só chegou o convite: nenhum código.
        expect(await emailsDe(email)).toHaveLength(1);

        for (const rota of ["/assinatura/planos", "/assinatura/pagamento"]) {
            await dela.goto(rota);
            await expect(dela.getByText("Seu escritório usa o sistema sem cobrança.")).toBeVisible();
            await expect(dela).toHaveURL(/\/assinatura(\?|$)/);
            await expect(dela.getByText(/R\$/)).toHaveCount(0);
        }
        await dela.goto("/advogado/escritorio");
        await expect(dela.getByText(/^Cortesia/).first()).toBeVisible();

        await page.reload();
        await expect(page.getByText(email)).toBeVisible();
        await expect(page.getByText("Aceito").first()).toBeVisible();
        await expect(botao(page, `Reenviar convite para ${email}`)).toHaveCount(0);
    });
}

test("sem cortesia, começa com o teste grátis, e o link usado não abre de novo", async ({page, browser}) => {
    const {link} = await convidarEscritorio(await novaAdministracao(), novoEmail("dora"));
    await page.goto(link);
    await dadosDoEscritorio(page, "Moura Advocacia");
    await acessoNovo(page, "Dora Moura");
    await expect(page.getByText("Você começa com 14 dias grátis, sem cartão.")).toBeVisible();
    await escolherCorECriar(page);
    await expect(titulo(page, "Olá, Dora")).toBeVisible();
    await page.goto("/assinatura");
    await expect(page.getByText(/Seu teste grátis vai até/)).toBeVisible();

    const outra = await outroAparelho(browser);
    await outra.goto(link);
    await expect(titulo(outra, NAO_VALE)).toBeVisible();
    await botao(outra, "Ir para a entrada").click();
    await expect(botao(outra, "Entrar")).toBeVisible();
});

test("quem já tem conta entra com a senha dela e ganha o escritório na mesma conta", async ({page}) => {
    const cliente = await novoCliente(await novoEscritorio());
    const {link} = await convidarEscritorio(await novaAdministracao(), cliente.email, true);
    await page.goto(link);
    await dadosDoEscritorio(page, "Alves Advocacia");
    // Sem saber que já tem conta, tenta criar outra.
    await acessoNovo(page, "Bruno Alves");
    await escolherCorECriar(page);
    await expect(page.getByText("Esse e-mail já tem conta. Digite a senha dessa conta.")).toBeVisible();
    await campo(page, "Sua senha").fill("senha-errada");
    await botao(page, "Continuar").click();
    await expect(page.getByText("Senha incorreta.")).toBeVisible();
    await campo(page, "Sua senha").fill(SENHA);
    await botao(page, "Continuar").click();
    await botao(page, "Criar escritório").click();
    await expect(titulo(page, "Olá, Bruno")).toBeVisible();
    await expect(page).toHaveURL(/\/advogado$/);
    expect(await sql(`SELECT count(*) FROM users WHERE email = '${cliente.email}'`)).toBe("1");
});

test("quem já está na conta não digita a senha, e cai no escritório novo", async ({page}) => {
    const e = await novoEscritorio("Lima Advogados");
    const {link} = await convidarEscritorio(await novaAdministracao(), e.email);
    await abrirComo(page, e, new URL(link).pathname);
    await dadosDoEscritorio(page, "Segunda Banca");
    await expect(campo(page, "Sua senha")).toHaveCount(0);
    await botao(page, "Continuar").click();
    await escolherCorECriar(page);
    await expect(titulo(page, "Olá, Ana")).toBeVisible();
    await page.getByRole("tab", {name: /Escritório/}).click();
    await expect(titulo(page, "Segunda Banca")).toBeVisible();
});

test("convite de outro e-mail não serve para a conta aberta, e sair dela deixa continuar", async ({page}) => {
    const e = await novoEscritorio();
    const email = novoEmail("dora");
    const {link} = await convidarEscritorio(await novaAdministracao(), email);
    // A API recusa, e a tela explica antes.
    const corpo = {nome: "Alheio", documento: "52998224725", telefone: "(21) 3555-0100", email_documentos: email, marca: "rubi", convite: link.split("/").at(-1)};
    await expect(api("POST", "/escritorios", e.token, corpo)).rejects.toThrow("convite_outro_email");
    await abrirComo(page, e, new URL(link).pathname);
    await expect(titulo(page, "Este convite é de outro e-mail")).toBeVisible();
    await expect(page.getByText(`O convite foi enviado para ${email}, mas você está na conta ${e.email}.`)).toBeVisible();
    await botao(page, "Sair desta conta e continuar").click();
    await expect(titulo(page, "Dados do escritório")).toBeVisible();
});

test("convite vencido, trocado ou cancelado explica e orienta, mesmo no meio do cadastro", async ({page}) => {
    const adm = await novaAdministracao();
    const vencido = await convidarEscritorio(adm, novoEmail("a"));
    await sql(`UPDATE convites_escritorio SET expira_em = NOW() - INTERVAL '1 hour' WHERE id = ${vencido.id}`);
    await page.goto(vencido.link);
    await expect(titulo(page, NAO_VALE)).toBeVisible();
    await expect(page.getByText(/Peça um novo convite a quem convidou você/)).toBeVisible();

    const email = novoEmail("b");
    const antigo = await convidarEscritorio(adm, email);
    await page.goto(antigo.link);
    await dadosDoEscritorio(page, "Moura Advocacia");
    await acessoNovo(page, "Dora Moura");
    const novo = await convidarEscritorio(adm, email);
    await escolherCorECriar(page);
    await expect(titulo(page, NAO_VALE)).toBeVisible();

    await page.goto(novo.link);
    await expect(titulo(page, "Dados do escritório")).toBeVisible();
    await api("DELETE", `/plataforma/convites/${novo.id}`, adm.token);
    await page.reload();
    await expect(titulo(page, NAO_VALE)).toBeVisible();
});

test("sem internet, o convite não é dado como vencido", async ({page}) => {
    const {link} = await convidarEscritorio(await novaAdministracao(), novoEmail("dora"));
    await page.route("**/cadastro/convites/*", (r) => r.abort());
    await page.goto(link);
    await expect(titulo(page, "Não conseguimos abrir o convite")).toBeVisible();
    await page.unroute("**/cadastro/convites/*");
    await botao(page, "Tentar de novo").click();
    await expect(titulo(page, "Dados do escritório")).toBeVisible();
});

test("se o e-mail do convite não sai, a administração é avisada, reenvia e depois cancela", async ({page}) => {
    const email = novoEmail("dora");
    await recusarEmail(email, true);
    await abrirComo(page, await novaAdministracao(), "/sistema/cadastro");
    await botao(page, "Convidar escritório").click();
    await campo(page, "E-mail").fill(email);
    await botao(page, "Enviar convite").click();
    await expect(page.getByText(`O convite para ${email} foi criado, mas o e-mail não saiu.`)).toBeVisible();
    await recusarEmail(email, false);
    await botao(page, "Enviar de novo").click();
    await expect(page.getByText(`Convite enviado para ${email}.`)).toBeVisible();
    await esperarEmail(email);
    await botao(page, `Reenviar convite para ${email}`).click();
    await esperarEmail(email, 2);
    await botao(page, `Cancelar convite para ${email}`).click();
    await expect(botao(page, `Cancelar convite para ${email}`)).toHaveCount(0);
    expect(await sql(`SELECT count(*) FROM convites_escritorio WHERE email = '${email}'`)).toBe("0");
});

test("quem não é da administração não vê a área Cadastro", async ({page}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    for (const [conta, nome] of [[e, "Olá, Ana"], [cliente, "Olá, Bruno"]] as const) {
        await abrirComo(page, conta, "/sistema/cadastro");
        await expect(titulo(page, nome)).toBeVisible();
        await expect(page.getByText("Convidar escritório")).toHaveCount(0);
        await expect(api("GET", "/plataforma/convites", conta.token)).rejects.toThrow("403");
        await expect(api("PATCH", "/plataforma/cadastro", conta.token, {aberto: true})).rejects.toThrow("403");
    }
    await page.goto("/favicon.ico");
    await page.evaluate(() => localStorage.clear());
    await page.goto("/sistema/cadastro");
    await expect(botao(page, "Entrar")).toBeVisible();
});
