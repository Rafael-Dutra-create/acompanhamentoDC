import type {Page} from "@playwright/test";
import {abrirComo, api, botao, campo, emailsDe, esperarEmail, expect, novoCliente, novoEscritorio, novoProcesso, outroAparelho, recusarEmail, sql, test, titulo} from "./apoio";

const PDF = {name: "holerite março.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n")};

async function preparar(page: Page) {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    await abrirComo(page, cliente, `/cliente/andamento/documentos?idProcesso=${id}`);
    await expect(titulo(page, "Enviar arquivos")).toBeVisible();
    return {e, cliente, id};
}

async function mandar(page: Page, recado: string) {
    const [seletor] = await Promise.all([page.waitForEvent("filechooser"), botao(page, "Escolher arquivos").click()]);
    await seletor.setFiles(PDF);
    await campo(page, "Recado (opcional)").fill(recado);
    await botao(page, "Enviar por e-mail").click();
}

test("documento do cliente chega no e-mail do escritório com o anexo e o recado", async ({page}) => {
    const {e} = await preparar(page);
    await mandar(page, "Segue o holerite que faltava.");
    await expect(titulo(page, "Documentos enviados")).toBeVisible();
    await botao(page, "Ver a lista").click();
    await expect(page.getByText("Enviado por e-mail")).toBeVisible();

    const email = await esperarEmail(e.emailDocumentos);
    expect(email.anexos).toEqual([{nome: PDF.name, tamanho: PDF.buffer.length}]);
    expect(email.texto).toContain("Segue o holerite que faltava.");
});

test("documento do escritório chega no e-mail do cliente", async ({page}) => {
    const {e, cliente, id} = await preparar(page);
    const antes = (await emailsDe(cliente.email)).length;
    await abrirComo(page, e, `/advogado/processo/documentos?id=${id}`);
    await page.getByRole("tab", {name: "Enviar ao cliente"}).click();
    await mandar(page, "Procuração para assinar.");
    await expect(page.getByText("Enviado por e-mail")).toBeVisible();
    const email = await esperarEmail(cliente.email, antes + 1);
    expect(email.anexos).toHaveLength(1);
});

test("se o e-mail não sai, a tela avisa e dá para tentar de novo", async ({page}) => {
    const {e, id} = await preparar(page);
    await recusarEmail(e.emailDocumentos, true);
    await mandar(page, "Vai falhar na primeira.");
    await botao(page, "Ver a lista").click();
    await expect(page.getByText("Saindo por e-mail")).toBeVisible();

    // A API insiste sozinha por horas. Aqui, pula direto para a última tentativa.
    const envio = `FROM envios_documentos WHERE processo_id = ${id}`;
    await expect.poll(() => sql(`SELECT COALESCE(ultimo_erro, '') ${envio}`)).not.toBe("");
    await sql(`UPDATE envios_documentos SET tentativas = 4, proxima_tentativa = NOW() WHERE processo_id = ${id}`);
    await expect(page.getByText("O e-mail não saiu")).toBeVisible();
    expect(await emailsDe(e.emailDocumentos)).toHaveLength(0);

    await recusarEmail(e.emailDocumentos, false);
    await botao(page, "Tentar de novo").click();
    await expect(page.getByText("Enviado por e-mail")).toBeVisible();
    expect((await esperarEmail(e.emailDocumentos)).anexos).toHaveLength(1);
});

test("se os arquivos do envio já foram apagados, o cliente escolhe de novo e o escritório é orientado", async ({page, browser}) => {
    const {e, id} = await preparar(page);
    await recusarEmail(e.emailDocumentos, true);
    await mandar(page, "Vai falhar e vencer.");
    await botao(page, "Ver a lista").click();
    // Como fica 30 dias depois da última tentativa.
    const envio = `FROM envios_documentos WHERE processo_id = ${id}`;
    await expect.poll(() => sql(`SELECT COALESCE(ultimo_erro, '') ${envio}`)).not.toBe("");
    await sql(`UPDATE envios_documentos SET status = 'falhou' WHERE processo_id = ${id}`);
    await sql(`UPDATE envio_anexos SET storage_key = NULL WHERE envio_id IN (SELECT id ${envio})`);
    await recusarEmail(e.emailDocumentos, false);

    const daEquipe = await outroAparelho(browser);
    await abrirComo(daEquipe, e, `/advogado/processo/documentos?id=${id}`);
    await botao(daEquipe, "Tentar de novo").click();
    await expect(daEquipe.getByText("Peça ao cliente para enviar de novo.")).toBeVisible();
    await expect(botao(daEquipe, "Escolher de novo")).toHaveCount(0);

    await page.reload();
    await botao(page, "Tentar de novo").click();
    await expect(page.getByText("Os arquivos deste envio não estão mais guardados.")).toBeVisible();
    await expect(botao(page, "Tentar de novo")).toHaveCount(0);
    const [seletor] = await Promise.all([page.waitForEvent("filechooser"), botao(page, "Escolher de novo").click()]);
    await seletor.setFiles(PDF);
    await botao(page, "Enviar por e-mail").click();
    expect((await esperarEmail(e.emailDocumentos)).anexos).toHaveLength(1);
});

// ------------------------------------------------------- Pedidos do escritório

const cartao = (page: Page, nome: string) => page.getByRole("button", {name: new RegExp(`^${nome}`)});

/** O pedido vem do escritório pela API; o cliente já está com a lista aberta. */
async function comPedido(page: Page, nomes: string[], recado?: string) {
    const p = await preparar(page);
    await api("POST", `/processos/${p.id}/pedidos-documentos`, p.e.token, {client_pedido_id: crypto.randomUUID(), cliente_id: p.cliente.id, nomes, recado});
    // Sem recarregar: a lista chega sozinha.
    await expect(titulo(page, /^Faltam? \d documentos?$/)).toBeVisible();
    return p;
}

async function anexar(page: Page, qual: number, ...nomes: string[]) {
    const [seletor] = await Promise.all([page.waitForEvent("filechooser"), botao(page, "Anexar").nth(qual).click()]);
    await seletor.setFiles(nomes.map((name) => ({...PDF, name})));
}

test("o escritório pede, o cliente envia, o escritório pede de novo e depois recebe", async ({page, browser}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    const doCliente = await outroAparelho(browser);
    await abrirComo(doCliente, cliente, "/cliente/processos");
    await expect(titulo(doCliente, "Olá, Bruno")).toBeVisible();

    await abrirComo(page, e, `/advogado/processo/${id}`);
    await expect(page.getByText("Nenhum documento pedido ainda.")).toBeVisible();
    await botao(page, "Pedir documentos").click();
    await expect(botao(page, "Escolha um documento")).toBeDisabled();
    await botao(page, "Holerites").click();
    await campo(page, "Documento 1").fill("Holerites de junho a agosto");
    await botao(page, "Termo de rescisão").click();
    await botao(page, "Escrever outro documento").click();
    await campo(page, "Documento 3").fill("Conta de luz");
    await campo(page, "Recado (opcional)").fill("Pode ser foto.");
    await botao(page, "Pedir 3 documentos").click();
    await expect(titulo(page, "Pedido enviado")).toBeVisible();

    await expect(doCliente.getByText("Faltam 3 documentos")).toBeVisible();
    await doCliente.getByRole("button", {name: "Avisos, 1 novos"}).click();
    await doCliente.getByRole("button", {name: /pediu 3 documentos/}).click();
    await expect(titulo(doCliente, "Faltam 3 documentos")).toBeVisible();
    await expect(doCliente.getByText("Recado do escritório: Pode ser foto.")).toBeVisible();
    await anexar(doCliente, 0, "junho.pdf", "julho.pdf");
    await anexar(doCliente, 0, "rescisao.pdf");
    await expect(doCliente.getByText("3 arquivos vão juntos, em um e-mail só.")).toBeVisible();
    await botao(doCliente, "Enviar por e-mail").click();
    await expect(titulo(doCliente, "Documentos enviados")).toBeVisible();
    await expect(doCliente.getByText("Falta 1 documento da lista.")).toBeVisible();
    await botao(doCliente, "Ver a lista").click();

    const email = await esperarEmail(e.emailDocumentos);
    expect(email.anexos.map((a) => a.nome)).toEqual(["junho.pdf", "julho.pdf", "rescisao.pdf"]);
    expect(email.texto).toMatch(/Holerites de junho a agosto[\s\S]*junho\.pdf[\s\S]*julho\.pdf[\s\S]*Termo de rescisão[\s\S]*rescisao\.pdf/);

    await botao(page, "Voltar").last().click();
    await botao(page, "Ver a lista").click();
    await expect(page.getByText("2 para conferir, 1 falta enviar.")).toBeVisible();
    await cartao(page, "Holerites de junho a agosto").click();
    await expect(page.getByText(e.emailDocumentos)).toBeVisible();
    await botao(page, "Pedir de novo").click();
    await expect(botao(page, "Pedir de novo")).toBeDisabled();
    await botao(page, "Foto cortada").click();
    await campo(page, "Motivo, que o cliente vai ler").fill("Foto cortada. Mostre a folha inteira.");
    await botao(page, "Pedir de novo").click();
    await expect(page.getByText("1 para conferir, 2 faltam enviar.")).toBeVisible();

    await expect(doCliente.getByText("O que corrigir: Foto cortada. Mostre a folha inteira.")).toBeVisible();
    await anexar(doCliente, 0, "junho-inteiro.pdf");
    await botao(doCliente, "Enviar por e-mail").click();
    await expect(titulo(doCliente, "Documentos enviados")).toBeVisible();
    expect((await esperarEmail(e.emailDocumentos, 2)).anexos.map((a) => a.nome)).toEqual(["junho-inteiro.pdf"]);

    await expect(page.getByText("2 para conferir, 1 falta enviar.")).toBeVisible();
    await cartao(page, "Holerites de junho a agosto").click();
    await botao(page, "Recebido").click();
    await cartao(page, "Termo de rescisão").click();
    await botao(page, "Recebido").click();
    await cartao(page, "Conta de luz").click();
    await botao(page, "Já recebi").click();
    await expect(page.getByText("Tudo recebido.")).toBeVisible();
    await botao(doCliente, "Ver a lista").click();
    await expect(titulo(doCliente, "Nada pendente")).toBeVisible();

    await cartao(page, "Conta de luz").click();
    await botao(page, "Desfazer recebido").click();
    await expect(titulo(doCliente, "Falta 1 documento")).toBeVisible();
});

test("o cliente avisa que não tem, muda de ideia, e o escritório tira da lista", async ({page, browser}) => {
    const {e, id} = await comPedido(page, ["Conta de luz"]);
    await botao(page, "Não tenho").click();
    await campo(page, "Conte ao escritório o que aconteceu").fill("Está no nome da minha mãe.");
    await botao(page, "Avisar").click();
    await expect(page.getByText("Você avisou: Está no nome da minha mãe.")).toBeVisible();
    await expect(titulo(page, "Nada pendente")).toBeVisible();

    const doEscritorio = await outroAparelho(browser);
    await abrirComo(doEscritorio, e, `/advogado/processo/documentos?id=${id}`);
    await expect(doEscritorio.getByText("1 o cliente não tem.")).toBeVisible();
    await cartao(doEscritorio, "Conta de luz").click();
    await expect(doEscritorio.getByText("“Está no nome da minha mãe.”")).toBeVisible();

    await botao(page, "Encontrei, quero enviar").click();
    await expect(titulo(page, "Falta 1 documento")).toBeVisible();
    await expect(doEscritorio.getByText("1 falta enviar.")).toBeVisible();
    await botao(doEscritorio, "Tirar da lista").click();
    await expect(doEscritorio.getByText("Nenhum documento pedido ainda.")).toBeVisible();
    await expect(titulo(page, "Enviar arquivos")).toBeVisible();
});

test("arquivo anexado a um documento que saiu da lista ainda pode ser enviado", async ({page}) => {
    const {e, id} = await comPedido(page, ["Contrato", "Conta de luz"]);
    await anexar(page, 0, "contrato.pdf");
    const {itens} = await api("GET", `/processos/${id}/pedidos-documentos`, e.token);
    await api("DELETE", `/pedidos-documentos/${itens[0].id}`, e.token);
    await expect(titulo(page, "Fora da lista")).toBeVisible();
    await botao(page, "Enviar por e-mail").click();
    await expect(titulo(page, "Documentos enviados")).toBeVisible();
    expect((await esperarEmail(e.emailDocumentos)).anexos).toHaveLength(1);
});

test("um cliente não vê o que foi pedido a outro do mesmo processo", async ({page}) => {
    const {e, id} = await comPedido(page, ["Documento só do Bruno"]);
    const outra = await novoCliente(e, "Carla Reis");
    await api("PUT", `/processos/${id}/clientes/${outra.id}`, e.token);
    await abrirComo(page, outra, `/cliente/andamento/documentos?idProcesso=${id}`);
    await expect(titulo(page, "Enviar arquivos")).toBeVisible();
    await expect(page.getByText("Documento só do Bruno")).toHaveCount(0);
});

test("arquivos demais ou pesados demais não saem, e a tela diz o limite", async ({page}) => {
    const {e} = await preparar(page);
    const escolher = async (arquivos: {name: string; mimeType: string; buffer: Buffer}[]) => {
        const [seletor] = await Promise.all([page.waitForEvent("filechooser"), botao(page, "Escolher arquivos").click()]);
        await seletor.setFiles(arquivos);
    };
    await escolher([{...PDF, buffer: Buffer.concat([PDF.buffer, Buffer.alloc(16 * 1024 * 1024)])}]);
    await expect(page.getByText(/O limite é 15 MB por envio\./)).toBeVisible();
    await expect(botao(page, "Enviar por e-mail")).toBeDisabled();
    await page.reload();
    await escolher(Array.from({length: 11}, (_, i) => ({...PDF, name: `folha-${i}.pdf`})));
    await expect(page.getByText(/Envie até \d+ arquivos por vez\./)).toBeVisible();
    await expect(botao(page, "Enviar por e-mail")).toBeDisabled();
    expect(await emailsDe(e.emailDocumentos)).toHaveLength(0);
});
