import {abrirComo, api, botao, campo, codigoDe, emailsDe, entrar, escritorioSemConfirmar, expect, novaAdministracao, novoEmail, novoEscritorio, outroCodigo, recusarEmail, SENHA, sql, test, titulo} from "./apoio";

const COMPUTADOR = {width: 1440, height: 1000};
const CELULAR = {width: 412, height: 900};

for (const [onde, viewport] of [["no computador", COMPUTADOR], ["no celular", CELULAR]] as const) {
    test(`${onde}, a conta nova só abre com o código, e depois vai para a tela pedida`, async ({page}) => {
        await page.setViewportSize(viewport);
        const e = await escritorioSemConfirmar();
        await abrirComo(page, e, "/advogado/clientes");
        await expect(titulo(page, "Confirme seu e-mail")).toBeVisible();
        await expect(page.getByText("Clientes", {exact: true})).toHaveCount(0);
        // Nada é enviado sem a pessoa pedir.
        expect(await emailsDe(e.email)).toHaveLength(0);
        await botao(page, "Enviar código").click();
        await expect(page.getByText(`Digite o código de 6 números que enviamos para ${e.email}.`, {exact: false})).toBeVisible();
        const primeiro = await codigoDe(e.email);

        // Ao reabrir, o código enviado continua valendo.
        await page.reload();
        await botao(page, "Confirmar e-mail").click();
        await expect(page.getByText("Digite os 6 números do código.")).toBeVisible();
        await campo(page, "Código").fill(outroCodigo(primeiro));
        await botao(page, "Confirmar e-mail").click();
        await expect(page.getByText(/Código errado ou vencido/)).toBeVisible();
        expect(await emailsDe(e.email)).toHaveLength(1);

        await botao(page, "Reenviar código").click();
        await expect(page.getByText(`Enviamos outro código para ${e.email}. O anterior não vale mais.`)).toBeVisible();
        const codigo = await codigoDe(e.email, 2);
        await campo(page, "Código").fill(` ${codigo.slice(0, 3)} ${codigo.slice(3)} `);
        await botao(page, "Confirmar e-mail").click();
        await expect(titulo(page, "Clientes")).toBeVisible();
        await expect(page).toHaveURL(/\/advogado\/clientes$/);
        await page.reload();
        await expect(titulo(page, "Clientes")).toBeVisible();
    });
}

test("quem errou o e-mail no cadastro corrige com a senha e passa a entrar com o certo", async ({page}) => {
    await page.setViewportSize(CELULAR);
    const e = await escritorioSemConfirmar();
    const certo = novoEmail("certo");
    const usado = (await novoEscritorio()).email;
    await page.goto("/login");
    await entrar(page, "Sou do escritório", e.email, SENHA);
    await botao(page, "Corrigir e-mail").click();
    await expect(campo(page, "E-mail certo")).toHaveValue(e.email);
    await campo(page, "E-mail certo").fill("certo");
    await botao(page, "Enviar código").click();
    for (const falta of ["Digite um e-mail válido.", "Digite sua senha."]) await expect(page.getByText(falta)).toBeVisible();
    await campo(page, "E-mail certo").fill(usado);
    await campo(page, "Sua senha").fill(SENHA);
    await botao(page, "Enviar código").click();
    await expect(page.getByText(/já (está )?cadastrado/i)).toBeVisible();
    await campo(page, "E-mail certo").fill(certo);
    await campo(page, "Sua senha").fill("senha-errada");
    await botao(page, "Enviar código").click();
    await expect(page.getByText("A senha atual está incorreta")).toBeVisible();
    await campo(page, "Sua senha").fill(SENHA);
    await botao(page, "Enviar código").click();
    await expect(page.getByText(`enviamos para ${certo}.`, {exact: false})).toBeVisible();
    await codigoDe(certo);

    // Reenviar para o endereço corrigido pede a senha, já com ele preenchido.
    await page.reload();
    await botao(page, "Reenviar código").click();
    await expect(campo(page, "E-mail certo")).toHaveValue(certo);
    await campo(page, "Sua senha").fill(SENHA);
    await botao(page, "Enviar código").click();
    await expect(page.getByText(`Enviamos outro código para ${certo}.`, {exact: false})).toBeVisible();
    await campo(page, "Código").fill(await codigoDe(certo, 2));
    await botao(page, "Confirmar e-mail").click();
    await expect(titulo(page, /Olá, Ana/)).toBeVisible();
    expect(await api("GET", "/me", e.token)).toMatchObject({email: certo, email_confirmado: true, email_pendente: null});
    expect(await emailsDe(e.email)).toHaveLength(0);
});

test("se o e-mail não sai, a tela avisa e deixa tentar de novo ou sair", async ({page}) => {
    await page.setViewportSize(CELULAR);
    const e = await escritorioSemConfirmar();
    await recusarEmail(e.email, true);
    await abrirComo(page, e, "/advogado");
    await botao(page, "Enviar código").click();
    await expect(page.getByText("Não foi possível enviar o e-mail; tente de novo")).toBeVisible();
    await expect(campo(page, "Código")).toHaveCount(0);
    await recusarEmail(e.email, false);
    await botao(page, "Enviar código").click();
    await expect(campo(page, "Código")).toBeVisible();
    await botao(page, "Sair").click();
    await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
    await page.goto("/advogado");
    await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
});

test("quem confirmou em outro lugar entra ao pedir outro código", async ({page}) => {
    const e = await escritorioSemConfirmar();
    await abrirComo(page, e, "/advogado");
    await expect(titulo(page, "Confirme seu e-mail")).toBeVisible();
    await sql(`UPDATE users SET email_confirmado_em = NOW() WHERE email = '${e.email}'`);
    await botao(page, "Enviar código").click();
    await expect(titulo(page, /Olá, Ana/)).toBeVisible();
    expect(await emailsDe(e.email)).toHaveLength(0);
});

test("se a API passa a exigir a confirmação durante o uso, a tela do código aparece", async ({page}) => {
    await page.setViewportSize(CELULAR);
    const e = await novoEscritorio();
    await abrirComo(page, e, "/advogado");
    await expect(titulo(page, /Olá, Ana/)).toBeVisible();
    await sql(`UPDATE users SET email_confirmado_em = NULL WHERE email = '${e.email}'`);
    await page.getByRole("tab", {name: /Clientes/}).click();
    await expect(titulo(page, "Confirme seu e-mail")).toBeVisible();
});

test("a administração do sistema chega ao painel dela depois de confirmar", async ({page}) => {
    const adm = await novaAdministracao();
    await sql(`UPDATE users SET email_confirmado_em = NULL WHERE email = '${adm.email}'`);
    await page.goto("/login");
    await entrar(page, "Sou cliente", adm.email, SENHA);
    await botao(page, "Enviar código").click();
    await campo(page, "Código").fill(await codigoDe(adm.email));
    await botao(page, "Confirmar e-mail").click();
    await expect(titulo(page, "Administração do sistema")).toBeVisible();
});
