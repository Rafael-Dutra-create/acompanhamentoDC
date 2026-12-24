import type {Page} from "@playwright/test";
import {abrirComo, api, botao, Escritorio, estornar, expect, noAsaas, novoCliente, novoEscritorio, novoProcesso, opcao, outroAparelho, pagar, referencia, sql, test, titulo, vencerHa} from "./apoio";

const HOJE_EM_UM_ANO = () => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toLocaleDateString("pt-BR", {day: "numeric", month: "long", year: "numeric"});
};

async function contratar(page: Page, ciclo: "Mensal" | "Anual", plano: string, forma: "Pix" | "Cartão de crédito" | "Boleto") {
    await opcao(page, ciclo).click();
    await opcao(page, plano).click();
    await opcao(page, forma).click();
    await botao(page, "Continuar").click();
    await expect(titulo(page, "Confira antes de pagar")).toBeVisible();
    await botao(page, "Ir para o pagamento").click();
    await expect(titulo(page, "Aguardando o pagamento")).toBeVisible();
}

/** Paga pela API, para os testes que começam depois da compra. */
async function comPlanoPago(ciclo: "mensal" | "anual", plano = "inicial"): Promise<Escritorio> {
    const e = await novoEscritorio();
    await api("POST", `/escritorios/${e.id}/assinatura`, e.token, {plano, forma: "pix", ciclo});
    await pagar(await referencia(e.id, "pendente"));
    await expect.poll(async () => (await api("GET", `/escritorios/${e.id}/assinatura`, e.token)).situacao).toBe("ativo");
    return e;
}

test("mensal no Pix: mostra o QR Code e a tela muda sozinha ao pagar", async ({page}) => {
    const e = await novoEscritorio();
    await abrirComo(page, e, "/assinatura");
    await expect(page.getByText("Em teste")).toBeVisible();
    await botao(page, "Escolher um plano").click();
    await contratar(page, "Mensal", "Inicial", "Pix");
    await expect(page.getByText("R$ 100,00")).toBeVisible();
    await expect(page.getByRole("img", {name: "QR Code do Pix"})).toBeVisible();

    const cobranca = await referencia(e.id, "pendente");
    await botao(page, "Copiar código Pix").click();
    await expect(page.getByText(/Código copiado/)).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`pix-de-teste-${cobranca}`);

    await pagar(cobranca);
    await expect(titulo(page, "Pagamento confirmado")).toBeVisible();
    await botao(page, "Ver minha assinatura").click();
    await expect(titulo(page, "Plano Inicial")).toBeVisible();
    await expect(page.getByText("Ativo", {exact: true})).toBeVisible();
});

test("anual no cartão: recusado não libera nada; aprovado em 12x libera o ano", async ({page}) => {
    const e = await novoEscritorio();
    await abrirComo(page, e, "/assinatura/planos");
    await contratar(page, "Anual", "Essencial", "Cartão de crédito");
    const [asaas] = await Promise.all([page.waitForEvent("popup"), botao(page, "Abrir página de pagamento").click()]);

    await asaas.getByRole("button", {name: "Cartão recusado"}).click();
    await expect(asaas.getByText("Pagamento não autorizado")).toBeVisible();
    await botao(page, "Já paguei, conferir").click();
    await expect(page.getByText("O pagamento ainda não foi confirmado.")).toBeVisible();

    await asaas.getByLabel("Parcelas").selectOption("12");
    await asaas.getByRole("button", {name: "Cartão aprovado"}).click();
    await expect(titulo(page, "Pagamento confirmado")).toBeVisible();
    await botao(page, "Ver minha assinatura").click();
    await expect(titulo(page, "Plano Essencial")).toBeVisible();
    await expect(page.getByText(/Cartão em 12x/)).toHaveCount(1);
    await expect(page.getByText("R$ 3.000,00")).toHaveCount(1);
});

test("do mensal para o anual: a cobrança mensal só para depois do pagamento", async ({page}) => {
    const e = await comPlanoPago("mensal");
    const mensal = await sql(`SELECT asaas_assinatura FROM assinaturas WHERE escritorio_id = ${e.id}`);
    await abrirComo(page, e, "/assinatura/planos");
    await contratar(page, "Anual", "Inicial", "Pix");
    expect((await noAsaas(mensal)).deleted).toBe(false);

    await pagar(await referencia(e.id, "pendente"));
    await expect(titulo(page, "Pagamento confirmado")).toBeVisible();
    await expect.poll(async () => (await noAsaas(mensal)).deleted).toBe(true);
    await botao(page, "Ver minha assinatura").click();
    await expect(page.getByText(/O plano anual não se renova sozinho/)).toBeVisible();
});

test("vencida: avisa na tolerância, depois pausa os cadastros, e pagar libera", async ({page}) => {
    const e = await comPlanoPago("anual");
    await vencerHa(e.id, 3);
    await abrirComo(page, e, "/advogado");
    await expect(titulo(page, "A assinatura venceu")).toBeVisible();
    await page.goto("/advogado/clientes");
    await expect(botao(page, "Cadastrar")).toBeEnabled();

    await vencerHa(e.id, 10);
    await page.goto("/advogado/clientes");
    await expect(botao(page, "Cadastrar")).toBeDisabled();
    await page.goto("/advogado");
    await expect(titulo(page, "Novos cadastros estão pausados")).toBeVisible();
    await botao(page, "Ver assinatura").click();
    await expect(page.getByText("Atrasado", {exact: true})).toBeVisible();
    await botao(page, "Renovar").click();
    await contratar(page, "Anual", "Inicial", "Pix");
    await pagar(await referencia(e.id, "pendente"));

    // Quem passou da tolerância ganha o ano a partir de hoje.
    await expect(page.getByText(`O plano Inicial está ativo até ${HOJE_EM_UM_ANO()}.`)).toBeVisible();
    await page.goto("/advogado/clientes");
    await expect(botao(page, "Cadastrar")).toBeEnabled();
});

test("perto do fim do ano, o Início oferece a renovação", async ({page}) => {
    const e = await comPlanoPago("anual");
    await vencerHa(e.id, -20);
    await abrirComo(page, e, "/advogado");
    await expect(titulo(page, "O plano anual está acabando")).toBeVisible();
    await botao(page, "Ver assinatura").click();
    await expect(botao(page, "Renovar")).toBeVisible();
});

test("subir cobra a diferença; descer fica para a renovação e não promete outro começo", async ({page}) => {
    const e = await comPlanoPago("anual");
    await abrirComo(page, e, "/assinatura/planos");
    await opcao(page, "Essencial").click();
    await botao(page, "Continuar").click();
    await botao(page, "Ir para o pagamento").click();
    await expect(page.getByText("Diferença para o plano Essencial")).toBeVisible();
    await expect(page.getByText("R$ 1.800,00")).toBeVisible();
    await pagar(await referencia(e.id, "pendente"));
    await expect(titulo(page, "Pagamento confirmado")).toBeVisible();

    await botao(page, "Ver minha assinatura").click();
    await botao(page, "Trocar de plano").click();
    await opcao(page, "Inicial").click();
    await botao(page, "Continuar").click();
    await expect(page.getByText(/Você não paga nada agora/)).toBeVisible();
    await botao(page, "Confirmar troca").click();
    await expect(titulo(page, "Plano Essencial")).toBeVisible();
    await expect(page.getByText("A renovação já vem no plano Inicial.")).toBeVisible();
    await expect(page.getByText(/já pago/)).toHaveCount(0);
});

test("estorno da compra tira o ano pago", async ({page}) => {
    const e = await novoEscritorio();
    await abrirComo(page, e, "/assinatura/planos");
    await contratar(page, "Anual", "Inicial", "Cartão de crédito");
    const [asaas] = await Promise.all([page.waitForEvent("popup"), botao(page, "Abrir página de pagamento").click()]);
    await asaas.getByLabel("Parcelas").selectOption("12");
    await asaas.getByRole("button", {name: "Cartão aprovado"}).click();
    await expect(titulo(page, "Pagamento confirmado")).toBeVisible();

    await estornar(await referencia(e.id, "paga"));
    await expect.poll(async () => referencia(e.id, "estornada")).toMatch(/^ins_/);
    await page.goto("/assinatura");
    await expect(page.getByText("Estornada")).toBeVisible();
    await expect(page.getByText("Ativo", {exact: true})).toHaveCount(0);
    // O teste grátis ainda não tinha acabado, então ele volta.
    await expect(page.getByText("Em teste")).toBeVisible();
});

test("quem não é administrador não contrata", async ({page}) => {
    const e = await comPlanoPago("mensal");
    await sql(`UPDATE escritorio_membros SET papel = 'advogado' WHERE escritorio_id = ${e.id}`);
    await abrirComo(page, e, "/assinatura");
    await expect(page.getByText(/Só o administrador do escritório contrata/)).toBeVisible();
    await expect(botao(page, "Trocar de plano")).toHaveCount(0);
    await expect(botao(page, "Cancelar assinatura")).toHaveCount(0);
});

test("cancelar para as cobranças, mas o que foi pago vale até o fim", async ({page}) => {
    const e = await comPlanoPago("mensal");
    const noProvedor = await sql(`SELECT asaas_assinatura FROM assinaturas WHERE escritorio_id = ${e.id}`);
    await abrirComo(page, e, "/assinatura");
    await botao(page, "Cancelar assinatura").click();
    await botao(page, "Manter assinatura").click();
    await expect(titulo(page, "Cancelar a assinatura?")).toHaveCount(0);
    expect((await noAsaas(noProvedor)).deleted).toBe(false);

    await botao(page, "Cancelar assinatura").click();
    await botao(page, "Sim, cancelar").click();
    await expect(page.getByText(/Você cancelou, mas pode usar tudo até/)).toBeVisible();
    await expect(botao(page, "Cancelar assinatura")).toHaveCount(0);
    await expect.poll(async () => (await noAsaas(noProvedor)).deleted).toBe(true);
    await page.goto("/advogado/clientes");
    await expect(botao(page, "Cadastrar")).toBeEnabled();
});

test("escritório bloqueado: a equipe entende o motivo, e o cliente continua acompanhando", async ({page, browser}) => {
    const e = await comPlanoPago("mensal");
    const cliente = await novoCliente(e);
    await novoProcesso(e, cliente.id);
    await sql(`UPDATE assinaturas SET bloqueada = TRUE WHERE escritorio_id = ${e.id}`);
    await abrirComo(page, e, "/assinatura");
    await expect(page.getByText(/O acesso da equipe foi bloqueado/)).toBeVisible();
    await expect(botao(page, "Trocar de plano")).toHaveCount(0);
    const doCliente = await outroAparelho(browser);
    await abrirComo(doCliente, cliente, "/cliente/processos");
    await doCliente.getByRole("button", {name: /Reclamação trabalhista/}).click();
    await expect(titulo(doCliente, "Reclamação trabalhista")).toBeVisible();
});
