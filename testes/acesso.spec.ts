import type {Page} from "@playwright/test";
import {abrirComo, api, botao, campo, Conta, emailsDe, entrar, esperarEmail, expect, novaAdministracao, novoCliente, novoEmail, novoEscritorio, outroAparelho, recusarEmail, SENHA, test, titulo} from "./apoio";

const COMPUTADOR = {width: 1440, height: 1000};
const CELULAR = {width: 412, height: 900};
const NOVA = "outra-senha-2";

async function pedirTroca(page: Page, email: string, senha = SENHA) {
    await botao(page, "Alterar e-mail").click();
    await campo(page, "E-mail novo").fill(email);
    await campo(page, "Senha atual").fill(senha);
    await botao(page, "Enviar código").click();
}

/** O código que chegou no e-mail novo. */
async function codigoDe(email: string, quantos = 1): Promise<string> {
    const codigo = /\b\d{6}\b/.exec((await esperarEmail(email, quantos)).texto)?.[0];
    if (!codigo) throw new Error("e-mail sem código");
    return codigo;
}

const outro = (codigo: string) => (codigo === "111111" ? "222222" : "111111");
const eu = (conta: Conta) => api("GET", "/me", conta.token);

test("trocar a senha confere os campos, tira os outros aparelhos e mantém este", async ({page, browser}) => {
    await page.setViewportSize(CELULAR);
    const e = await novoEscritorio();
    const antigo = await outroAparelho(browser);
    await antigo.goto("/login");
    await entrar(antigo, "Sou do escritório", e.email, SENHA);
    await expect(titulo(antigo, /Olá, Ana/)).toBeVisible();

    await abrirComo(page, e, "/advogado/escritorio");
    await botao(page, "Alterar senha").click();
    await botao(page, "Salvar senha").click();
    for (const falta of ["Digite a senha atual.", "Use pelo menos 8 caracteres."]) await expect(page.getByText(falta)).toBeVisible();
    await campo(page, "Senha atual").fill("senha-errada");
    await campo(page, "Nova senha").fill(NOVA);
    await campo(page, "Repita a nova senha").fill("diferente-1");
    await botao(page, "Salvar senha").click();
    await expect(page.getByText("As senhas não são iguais.")).toBeVisible();
    await campo(page, "Repita a nova senha").fill(NOVA);
    await botao(page, "Salvar senha").click();
    // Errar a senha atual não derruba quem está usando.
    await expect(page.getByText("A senha atual está incorreta")).toBeVisible();
    await campo(page, "Senha atual").fill(SENHA);
    await botao(page, "Salvar senha").click();
    await expect(page.getByText(/^Senha alterada\./)).toBeVisible();

    await page.reload();
    await expect(titulo(page, "E-mail e senha")).toBeVisible();
    await antigo.reload();
    await expect(botao(antigo, "Entrar")).toBeVisible();
    await entrar(antigo, "Sou do escritório", e.email, SENHA);
    await expect(antigo.getByText(/incorret|inválid/i)).toBeVisible();
    await campo(antigo, "Senha").fill(NOVA);
    await botao(antigo, "Entrar").click();
    await expect(titulo(antigo, /Olá, Ana/)).toBeVisible();
});

test("quem esqueceu a senha atual recebe o link sem sair da conta", async ({page}) => {
    await page.setViewportSize(COMPUTADOR);
    const e = await novoEscritorio();
    await abrirComo(page, e, "/advogado/escritorio");
    await botao(page, "Alterar senha").click();
    await botao(page, "Esqueci a senha atual").click();
    await expect(page.getByText(`Enviamos para ${e.email} um link para criar outra senha. Ele vale por 1 hora.`)).toBeVisible();
    await expect.poll(async () => (await emailsDe(e.email)).some((m) => m.texto.includes("redefinir-senha"))).toBe(true);
});

for (const [onde, viewport] of [["no computador", COMPUTADOR], ["no celular", CELULAR]] as const) {
    test(`${onde}, o cliente troca o e-mail pelo código, mesmo fechando no meio, e entra com o novo`, async ({page}) => {
        await page.setViewportSize(viewport);
        const c = await novoCliente(await novoEscritorio());
        const novo = novoEmail("novo");
        await abrirComo(page, c, "/cliente/perfil");
        await botao(page, "Alterar e-mail").click();
        await expect(page.getByText(/O escritório envia documentos para o e-mail que ele cadastrou/)).toBeVisible();
        await botao(page, "Enviar código").click();
        for (const falta of ["Digite um e-mail válido.", "Digite a senha atual."]) await expect(page.getByText(falta)).toBeVisible();
        await campo(page, "E-mail novo").fill(novo);
        await campo(page, "Senha atual").fill("senha-errada");
        await botao(page, "Enviar código").click();
        await expect(page.getByText("A senha atual está incorreta")).toBeVisible();
        await campo(page, "Senha atual").fill(SENHA);
        await botao(page, "Enviar código").click();
        await expect(titulo(page, "Confirmar e-mail")).toBeVisible();
        const codigo = await codigoDe(novo);
        expect((await eu(c)).email).toBe(c.email);

        await page.reload();
        await expect(page.getByText(`Falta confirmar ${novo}`)).toBeVisible();
        await botao(page, "Digitar o código").click();
        await botao(page, "Confirmar e-mail").click();
        await expect(page.getByText("Digite os 6 números do código.")).toBeVisible();
        await campo(page, "Código").fill(outro(codigo));
        await botao(page, "Confirmar e-mail").click();
        await expect(page.getByText(/Código errado ou vencido/)).toBeVisible();
        // Como quem cola do e-mail, com espaços junto.
        await campo(page, "Código").fill(` ${codigo.slice(0, 3)} ${codigo.slice(3)} `);
        await botao(page, "Confirmar e-mail").click();
        await expect(page.getByText(`E-mail alterado. Agora você entra com ${novo}.`)).toBeVisible();
        await expect(page.getByText(`Você entra com ${novo}.`, {exact: true})).toBeVisible();
        await expect(page.getByText(/Falta confirmar/)).toHaveCount(0);

        await botao(page, "Sair").click();
        await page.goto("/login");
        await entrar(page, "Sou cliente", novo, SENHA);
        await expect(page).toHaveURL(/\/cliente/);
        await expect(botao(page, "Entrar")).toHaveCount(0);
    });
}

test("e-mail igual, já usado ou que não chega avisa; reenviar troca o código e desistir cancela", async ({page}) => {
    await page.setViewportSize(CELULAR);
    const e = await novoEscritorio();
    const usado = (await novoEscritorio()).email;
    const [novo, semCaixa] = [novoEmail("novo"), novoEmail("recusado")];
    await abrirComo(page, e, "/advogado/escritorio");
    await pedirTroca(page, e.email);
    await expect(page.getByText("Este já é o e-mail da sua conta")).toBeVisible();
    await campo(page, "E-mail novo").fill(usado);
    await botao(page, "Enviar código").click();
    await expect(page.getByText(/já (está )?cadastrado/i)).toBeVisible();
    await recusarEmail(semCaixa, true);
    await campo(page, "E-mail novo").fill(semCaixa);
    await botao(page, "Enviar código").click();
    await expect(page.getByText("Não foi possível enviar o e-mail; tente de novo")).toBeVisible();
    // Sem o e-mail, não fica nada à espera de um código que nunca chegou.
    expect((await eu(e)).email_pendente).toBeNull();

    await campo(page, "E-mail novo").fill(novo);
    await botao(page, "Enviar código").click();
    await expect(titulo(page, "Confirmar e-mail")).toBeVisible();
    const primeiro = await codigoDe(novo);
    await botao(page, "Reenviar código").click();
    await expect(campo(page, "E-mail novo")).toHaveValue(novo);
    await campo(page, "Senha atual").fill(SENHA);
    await botao(page, "Enviar código").click();
    await expect(titulo(page, "Confirmar e-mail")).toBeVisible();
    const segundo = await codigoDe(novo, 2);
    // Um em um milhão: os dois códigos saírem iguais.
    if (primeiro !== segundo) {
        await campo(page, "Código").fill(primeiro);
        await botao(page, "Confirmar e-mail").click();
        await expect(page.getByText(/Código errado ou vencido/)).toBeVisible();
    }

    await botao(page, "Desistir da alteração").click();
    await expect(page.getByText("Alteração cancelada. Seu e-mail continua o mesmo.")).toBeVisible();
    await expect(page.getByText(/Falta confirmar/)).toHaveCount(0);
    expect(await eu(e)).toMatchObject({email: e.email, email_pendente: null});
});

test("a administração do sistema também troca a senha e o e-mail", async ({page}) => {
    await page.setViewportSize(COMPUTADOR);
    const adm = await novaAdministracao();
    const novo = novoEmail("sistema");
    await abrirComo(page, adm, "/sistema");
    await pedirTroca(page, novo);
    await expect(titulo(page, "Confirmar e-mail")).toBeVisible();
    await campo(page, "Código").fill(await codigoDe(novo));
    await botao(page, "Confirmar e-mail").click();
    await expect(page.getByText(`E-mail alterado. Agora você entra com ${novo}.`)).toBeVisible();
    await expect(page.getByText(/O escritório envia documentos/)).toHaveCount(0);
    await botao(page, "Alterar senha").click();
    await campo(page, "Senha atual").fill(SENHA);
    await campo(page, "Nova senha").fill(NOVA);
    await campo(page, "Repita a nova senha").fill(NOVA);
    await botao(page, "Salvar senha").click();
    await expect(page.getByText(/^Senha alterada\./)).toBeVisible();
    await expect(titulo(page, "Administração do sistema")).toBeVisible();
});
