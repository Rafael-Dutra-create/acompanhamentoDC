import {abrirComo, api, botao, campo, esperarEmail, expect, linkDo, novoCliente, novoCnpj, novoEmail, novoEscritorio, SENHA, sql, test, titulo} from "./apoio";

const COMPUTADOR = {width: 1440, height: 900};

for (const [onde, tamanho] of [["celular", null], ["computador", COMPUTADOR]] as const) {
    test(`no ${onde}, privacidade e termos abrem sem conta, avisam que são rascunho e voltam para a entrada`, async ({page}) => {
        if (tamanho) await page.setViewportSize(tamanho);
        await page.goto("/login");
        await page.getByRole("link", {name: "Privacidade e termos de uso"}).click();
        await expect(page).toHaveURL(/\/privacidade$/);
        await expect(titulo(page, "Seus direitos")).toBeVisible();
        await expect(page.getByText("Rascunho.")).toBeVisible();
        await page.getByRole("tab", {name: "Termos de uso"}).click();
        await expect(page).toHaveURL(/\/termos$/);
        await expect(titulo(page, "Para escritórios")).toBeVisible();
        await expect(page.getByText("Rascunho.")).toBeVisible();
        await botao(page, "Voltar").click();
        await expect(botao(page, "Entrar")).toBeVisible();

        // Quem abre direto pelo endereço também tem para onde voltar.
        await page.goto("/termos");
        await botao(page, "Voltar").click();
        await expect(botao(page, "Entrar")).toBeVisible();
    });
}

test("no convite, o celular é opcional, mas não aceita um número pela metade", async ({page}) => {
    const e = await novoEscritorio();
    const email = novoEmail("bia");
    const {id} = await api("POST", `/escritorios/${e.id}/clientes`, e.token, {nome: "Bia Souza", email});
    await api("POST", `/escritorios/${e.id}/convites`, e.token, {cliente_id: id});
    await page.goto(linkDo(await esperarEmail(email)));
    await expect(page.getByText(email)).toBeVisible();
    await campo(page, "Nome completo").fill("Bia Souza");
    await campo(page, "Crie uma senha").fill(SENHA);
    await campo(page, "Repita a senha").fill(SENHA);
    await campo(page, "Celular (opcional)").fill("9555");
    await botao(page, "Criar conta").click();
    await expect(page.getByText("Digite o celular com DDD.")).toBeVisible();

    // Ler o aviso não apaga o que já foi digitado.
    await campo(page, "Celular (opcional)").fill("");
    await page.getByRole("link", {name: "aviso de privacidade"}).click();
    await expect(titulo(page, "O que guardamos")).toBeVisible();
    await botao(page, "Voltar").click();
    await expect(campo(page, "Nome completo")).toHaveValue("Bia Souza");
    await botao(page, "Criar conta").click();
    await expect(titulo(page, "Olá, Bia")).toBeVisible();
    expect(await sql(`SELECT COALESCE(telefone, 'vazio') FROM users WHERE email = '${email}'`)).toContain("vazio");
});

test("no cadastro do escritório, ler os termos não perde o que foi digitado", async ({page}) => {
    await page.goto("/escritorio");
    await campo(page, "Nome do escritório").fill("Moura Advocacia");
    await campo(page, "CNPJ ou CPF").fill(novoCnpj());
    await campo(page, "Telefone").fill("(21) 3555-0100");
    await campo(page, "E-mail para receber documentos").fill(novoEmail("documentos"));
    await botao(page, "Continuar").click();
    await campo(page, "Nome completo").fill("Dora Moura");
    await page.getByRole("link", {name: "termos de uso"}).click();
    await expect(titulo(page, "O que é o serviço")).toBeVisible();
    await botao(page, "Voltar").click();
    await expect(campo(page, "Nome completo")).toHaveValue("Dora Moura");
});

test("cliente e equipe acham a privacidade no perfil e voltam para ele", async ({page}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    for (const [conta, rota, tela] of [[cliente, "/cliente/perfil", "Meu perfil"], [e, "/advogado/escritorio", "Equipe"]] as const) {
        for (const tamanho of [{width: 412, height: 915}, COMPUTADOR]) {
            await page.setViewportSize(tamanho);
            await abrirComo(page, conta, rota);
            await page.getByRole("link", {name: "Aviso de privacidade"}).click();
            await expect(titulo(page, "Com quem compartilhamos")).toBeVisible();
            await botao(page, "Voltar").click();
            await expect(titulo(page, tela)).toBeVisible();
        }
    }
});
