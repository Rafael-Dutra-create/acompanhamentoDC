import type {Page} from "@playwright/test";
import {abrirComo, api, botao, campo, Escritorio, expect, novoCliente, novoEscritorio, novoProcesso, opcao, outroAparelho, test, titulo} from "./apoio";

const COMPUTADOR = {width: 1440, height: 900};
const ano = new Date().getFullYear() + 1;
const chegou = (page: Page, texto: string | RegExp) => expect(page.getByText(texto).last()).toBeVisible();

async function preparar() {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    return {e, cliente, id};
}

for (const [onde, viewport] of [["no computador", COMPUTADOR], ["no celular", {width: 412, height: 900}]] as const) {
    test(`${onde}, a audiência marcada pelo escritório aparece para o cliente até ser desmarcada`, async ({page, browser}) => {
        await page.setViewportSize(viewport);
        const {e, cliente, id} = await preparar();
        await abrirComo(page, e, `/advogado/processo/${id}`);
        await expect(page.getByText("Nenhuma audiência ou reunião marcada.")).toBeVisible();

        await botao(page, "Marcar").click();
        await botao(page, "Salvar data").click();
        await expect(page.getByText("Use o formato dia/mês/ano.")).toBeVisible();
        await campo(page, "Dia").fill("04/02/2020");
        await campo(page, "Hora").fill("14h");
        await botao(page, "Salvar data").click();
        await expect(page.getByText("Esse dia e horário já passaram.")).toBeVisible();
        await campo(page, "Dia").fill(`04/02/${ano}`);
        await campo(page, "Orientação para o cliente (opcional)").fill("Chegue 30 minutos antes.");
        await botao(page, "Salvar data").click();
        const marcada = page.getByRole("button", {name: /Audiência.*às 14h/});
        await expect(marcada).toBeVisible();

        const doCliente = await outroAparelho(browser);
        await doCliente.setViewportSize(viewport);
        await abrirComo(doCliente, cliente, "/cliente/processos");
        await doCliente.getByText("Audiência em 4 de fevereiro, às 14h").click();
        await chegou(doCliente, /às 14h\. Chegue 30 minutos antes\./);

        await marcada.click();
        await botao(page, "Perícia").click();
        await campo(page, "Hora").fill("9:30");
        await botao(page, "Salvar data").click();
        await expect(page.getByRole("button", {name: /Perícia.*às 9h30/})).toBeVisible();
        await abrirComo(page, e, "/advogado");
        await page.getByRole("button", {name: /Bruno Alves.*Perícia, às 9h30/}).click();
        await page.getByRole("button", {name: /Perícia.*às 9h30/}).click();
        await botao(page, "Desmarcar").click();
        await botao(page, "Sim, desmarcar").click();
        await expect(page.getByText("Nenhuma audiência ou reunião marcada.")).toBeVisible();
        await doCliente.reload();
        await chegou(doCliente, "Em andamento");
        await expect(doCliente.getByText(/às 9h30|às 14h/)).toHaveCount(0);
    });
}

test("a etapa escolhida pelo escritório aparece para o cliente, e some quando é tirada", async ({page, browser}) => {
    const {e, cliente, id} = await preparar();
    await abrirComo(page, e, `/advogado/processo/${id}`);
    const etapa = (p: Page) => p.getByLabel("Etapa atual: Sentença");
    const escolher = async (nome: string) => {
        await botao(page, "Editar processo").click();
        await opcao(page, nome).click();
        await botao(page, "Salvar").click();
        await expect(titulo(page, "Reclamação trabalhista")).toBeVisible();
    };
    await expect(page.getByText("Nenhum andamento ainda.")).toBeVisible();
    await expect(etapa(page)).toHaveCount(0);
    await escolher("Sentença");
    await expect(etapa(page)).toBeVisible();
    const doCliente = await outroAparelho(browser);
    await abrirComo(doCliente, cliente, `/cliente/andamento/andamento?idProcesso=${id}`);
    await expect(etapa(doCliente)).toBeVisible();
    await escolher("Não mostrar");
    await expect(etapa(page)).toHaveCount(0);
});

async function enviar(cliente: {id: number; token: string}, processoId: number, pedidoId: number) {
    const form = new FormData();
    form.append("client_envio_id", crypto.randomUUID());
    form.append("pedido_ids", String(pedidoId));
    form.append("arquivos", new Blob(["%PDF-1.4\ntrailer<</Root 1 0 R>>\n%%EOF\n"], {type: "application/pdf"}), "rg.pdf");
    const r = await fetch(`http://api:8080/api/v1/processos/${processoId}/documentos`, {method: "POST", headers: {Authorization: `Bearer ${cliente.token}`}, body: form});
    expect(r.ok, await r.text()).toBe(true);
}

const pedir = async (e: Escritorio, processoId: number, clienteId: number, ...nomes: string[]) => {
    await api("POST", `/processos/${processoId}/pedidos-documentos`, e.token, {client_pedido_id: crypto.randomUUID(), cliente_id: clienteId, nomes});
    return (await api("GET", `/processos/${processoId}/pedidos-documentos`, e.token)).itens as {id: number; nome: string}[];
};

test("o início junta os documentos de todos os processos e deixa marcar como recebido", async ({page}) => {
    await page.setViewportSize(COMPUTADOR);
    const {e, cliente: bruno, id} = await preparar();
    const carla = await novoCliente(e, "Carla Reis");
    const outro = await novoProcesso(e, carla.id, "Inventário da família");
    const pedidos = await pedir(e, id, bruno.id, "Holerites", "Termo de rescisão");
    await pedir(e, outro.id, carla.id, "Certidão de óbito");

    await abrirComo(page, e, "/advogado");
    await expect(titulo(page, "Falta o cliente enviar")).toBeVisible();
    await chegou(page, "Certidão de óbito");
    await expect(titulo(page, "Documentos para conferir no e-mail")).toHaveCount(0);

    // Chega sem recarregar a página.
    await enviar(bruno, id, pedidos.find((p) => p.nome === "Holerites")!.id);
    const receber = botao(page, "Marcar recebido: Holerites, de Bruno Alves");
    await expect(receber).toBeVisible();
    await page.getByRole("link", {name: "Clientes"}).click();
    await chegou(page, "1 para conferir");
    await chegou(page, "Falta 1 documento");
    await page.getByRole("link", {name: "Início"}).click();
    await receber.click();
    await expect(titulo(page, "Documentos para conferir no e-mail")).toHaveCount(0);
    const status = (await api("GET", `/processos/${id}/pedidos-documentos`, e.token)).itens.find((p: {nome: string}) => p.nome === "Holerites").status;
    expect(status).toBe("recebido");
});

test("o horário de atendimento do escritório aparece no perfil do cliente", async ({page, browser}) => {
    const {e, cliente} = await preparar();
    await abrirComo(page, e, "/advogado/escritorio");
    await campo(page, "Horário de atendimento (opcional)").fill("Segunda a sexta, das 9h às 18h");
    await botao(page, "Salvar horário").click();
    await expect(botao(page, "Salvar horário")).toHaveCount(0);
    const doCliente = await outroAparelho(browser);
    await abrirComo(doCliente, cliente, "/cliente/perfil");
    await expect(doCliente.getByText("Segunda a sexta, das 9h às 18h")).toBeVisible();
    await expect(doCliente.getByText("(21) 3555-0100")).toBeVisible();

    await page.setViewportSize(COMPUTADOR);
    await page.reload();
    await campo(page, "Horário de atendimento (opcional)").fill("");
    await botao(page, "Salvar").click();
    await expect(page.getByText("Dados salvos")).toBeVisible();
    await doCliente.reload();
    await expect(doCliente.getByText("(21) 3555-0100")).toBeVisible();
    await expect(doCliente.getByText("Horário de atendimento")).toHaveCount(0);
});

test.describe("fora do fuso de São Paulo", () => {
    test.use({timezoneId: "Asia/Tokyo"});
    test("a audiência continua no dia e na hora do fórum, e some quando passa", async ({page}) => {
        const {e, cliente, id} = await preparar();
        await api("POST", `/processos/${id}/compromissos`, e.token, {data: `${ano}-02-04`, hora: "23:30", titulo: "Audiência"});
        await abrirComo(page, cliente, "/cliente/processos");
        await expect(page.getByText("Audiência em 4 de fevereiro, às 23h30")).toBeVisible();
        await abrirComo(page, e, "/advogado");
        await expect(page.getByRole("button", {name: /Bruno Alves.*Audiência, às 23h30/})).toBeVisible();

        await api("PATCH", `/compromissos/${(await api("GET", `/processos/${id}/compromissos`, e.token)).itens[0].id}`, e.token, {data: "2024-02-04"});
        await page.reload();
        await expect(titulo(page, "Últimas mudanças")).toBeVisible();
        await expect(titulo(page, "Próximas datas")).toHaveCount(0);
        await abrirComo(page, cliente, "/cliente/processos");
        await expect(page.getByText("Em andamento")).toBeVisible();
    });
});
