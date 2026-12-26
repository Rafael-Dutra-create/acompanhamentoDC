import type {Page} from "@playwright/test";
import {abrirComo, api, botao, campo, emailsDe, Escritorio, expect, novoCliente, novoEscritorio, novoMembro, novoProcesso, outroAparelho, test, titulo} from "./apoio";

const COMPUTADOR = {width: 1440, height: 1000};
const CELULAR = {width: 412, height: 900};
const hoje = new Date().toLocaleDateString("sv-SE", {timeZone: "America/Sao_Paulo"});
const em = (dias: number) => new Date(Date.parse(hoje) + dias * 86_400_000).toISOString().slice(0, 10);
const noCampo = (data: string) => data.split("-").reverse().join("/");
const mesesAte = (data: string) => (Number(data.slice(0, 4)) - Number(hoje.slice(0, 4))) * 12 + Number(data.slice(5, 7)) - Number(hoje.slice(5, 7));

const prazo = (e: Escritorio, processo: number, nome: string, data: string, hora = ""): Promise<{id: number}> =>
    api("POST", `/processos/${processo}/prazos`, e.token, {titulo: nome, data, hora});
const cumprir = (page: Page, nome: string) => botao(page, `Marcar cumprido: ${nome}`);

/** Vai até o mês e abre o dia. */
async function abrirDia(page: Page, data: string) {
    for (let i = mesesAte(data); i > 0; i--) await botao(page, "Próximo mês").click();
    for (let i = mesesAte(data); i < 0; i++) await botao(page, "Mês anterior").click();
    await page.getByRole("button", {name: new RegExp(`^${Number(data.slice(8))} de `)}).click();
}

/** Ana e Caio, cada um com um processo. */
async function doisAdvogados() {
    const e = await novoEscritorio();
    const [bruno, carla] = [await novoCliente(e, "Bruno Alves"), await novoCliente(e, "Carla Reis")];
    const caio = await novoMembro(e, "advogado", "Caio Prado");
    const membros = (await api("GET", `/escritorios/${e.id}/membros`, e.token)).itens as {id: number; nome: string}[];
    const daAna = await novoProcesso(e, bruno.id, "Cobrança indevida");
    const doCaio = await novoProcesso(e, carla.id, "Inventário da família");
    await api("PATCH", `/processos/${doCaio.id}`, e.token, {responsavel_id: membros.find((m) => m.nome === "Caio Prado")!.id});
    return {e, bruno, carla, caio, daAna: daAna.id, doCaio: doCaio.id};
}

for (const [onde, viewport] of [["no computador", COMPUTADOR], ["no celular", CELULAR]] as const) {
    test(`${onde}, o prazo é criado, corrigido, cumprido, desfeito e removido`, async ({page}) => {
        await page.setViewportSize(viewport);
        const e = await novoEscritorio();
        const {id} = await novoProcesso(e, (await novoCliente(e)).id);
        const data = em(40);
        await abrirComo(page, e, "/advogado/calendario");
        await expect(page.getByText("Nada marcado neste dia.")).toBeVisible();

        await botao(page, "Novo prazo").click();
        await botao(page, "Salvar prazo").click();
        for (const falta of ["Escolha o processo.", "Diga o que precisa ser feito. Exemplo: Contestação.", "Use o formato dia/mês/ano."]) await expect(page.getByText(falta)).toBeVisible();
        await page.getByRole("button", {name: /Bruno Alves/}).click();
        await expect(page.getByText("Responsável: Ana Lima")).toBeVisible();
        await campo(page, "O que precisa ser feito").fill("Contestação");
        await campo(page, "Data final").fill(noCampo(data));
        await campo(page, "Hora (opcional)").fill("18h");
        await botao(page, "Salvar prazo").click();
        await expect(titulo(page, "Calendário")).toBeVisible();

        await abrirDia(page, data);
        await expect(page.getByText("Prazo, até 18h")).toBeVisible();
        await botao(page, "Editar: Contestação").click();
        await expect(campo(page, "Hora (opcional)")).toHaveValue("18:00");
        await campo(page, "O que precisa ser feito").fill("Entregar a contestação");
        await campo(page, "Hora (opcional)").fill("");
        await botao(page, "Salvar prazo").click();
        await cumprir(page, "Entregar a contestação").click();
        await expect(page.getByText("Cumprido", {exact: true})).toBeVisible();
        const salvo = async () => (await api("GET", `/processos/${id}/prazos`, e.token)).itens[0];
        expect(await salvo()).toMatchObject({titulo: "Entregar a contestação", data, hora: null, cumprido_em: expect.any(String)});
        await botao(page, "Desfazer: Entregar a contestação").click();
        await expect(cumprir(page, "Entregar a contestação")).toBeVisible();
        expect((await salvo()).cumprido_em).toBeNull();

        await botao(page, "Editar: Entregar a contestação").click();
        await botao(page, "Remover prazo").click();
        await botao(page, "Sim, remover").click();
        await expect(page.getByText("Nada marcado neste dia.")).toBeVisible();
        expect((await api("GET", `/processos/${id}/prazos`, e.token)).itens).toEqual([]);
    });
}

test("o atrasado aparece no menu, no início e no calendário até ser cumprido", async ({page}) => {
    await page.setViewportSize(COMPUTADOR);
    const e = await novoEscritorio();
    const {id} = await novoProcesso(e, (await novoCliente(e)).id);
    await prazo(e, id, "Juntar procuração", em(-2));
    await prazo(e, id, "Entregar réplica", hoje);
    await prazo(e, id, "Recurso", em(1));
    await prazo(e, id, "Alegações finais", em(20));
    await abrirComo(page, e, "/advogado");
    await expect(titulo(page, "Prazos")).toBeVisible();
    for (const [nome, quando] of [["Juntar procuração", "Venceu há 2 dias"], ["Entregar réplica", "Vence hoje"], ["Recurso", "Vence amanhã"]]) {
        await expect(page.getByRole("button", {name: new RegExp(`${nome}.*${quando}`)})).toBeVisible();
    }
    await expect(page.getByText("Alegações finais")).toHaveCount(0);

    const menu = page.getByRole("navigation", {name: "Principal"});
    await menu.getByRole("link", {name: "Calendário, 1 prazo atrasado"}).click();
    await expect(titulo(page, "1 prazo atrasado")).toBeVisible();
    await cumprir(page, "Juntar procuração").first().click();
    await expect(titulo(page, "1 prazo atrasado")).toHaveCount(0);
    await expect(menu.getByRole("link", {name: "Calendário", exact: true})).toBeVisible();
    await menu.getByRole("link", {name: "Início"}).click();
    await expect(page.getByRole("button", {name: /Entregar réplica/})).toBeVisible();
    await expect(page.getByRole("button", {name: /Juntar procuração/})).toHaveCount(0);
});

test("o advogado começa nos processos dele e pode ver o escritório todo; o administrador começa em todos", async ({page, browser}) => {
    await page.setViewportSize(COMPUTADOR);
    const {e, caio, daAna, doCaio} = await doisAdvogados();
    await prazo(e, daAna, "Réplica da Ana", hoje);
    await prazo(e, daAna, "Atrasado da Ana", em(-3));
    await prazo(e, doCaio, "Partilha do Caio", hoje);

    await abrirComo(page, caio, "/advogado");
    await expect(page.getByRole("button", {name: /Partilha do Caio/})).toBeVisible();
    await expect(page.getByText("Réplica da Ana")).toHaveCount(0);
    await page.getByRole("link", {name: "Calendário", exact: true}).click();
    await expect(page.getByRole("radio", {name: "Meus processos"})).toBeChecked();
    await expect(cumprir(page, "Partilha do Caio")).toBeVisible();
    await expect(cumprir(page, "Réplica da Ana")).toHaveCount(0);
    await expect(titulo(page, /atrasado/)).toHaveCount(0);
    await page.getByRole("radio", {name: "Todo o escritório"}).click();
    await expect(cumprir(page, "Réplica da Ana")).toBeVisible();
    await expect(titulo(page, "1 prazo atrasado")).toBeVisible();

    const daAdministradora = await outroAparelho(browser);
    await daAdministradora.setViewportSize(CELULAR);
    await abrirComo(daAdministradora, e, "/advogado/calendario");
    await expect(daAdministradora.getByRole("radio", {name: "Todo o escritório"})).toBeChecked();
    await expect(cumprir(daAdministradora, "Partilha do Caio")).toBeVisible();
    await botao(daAdministradora, "Responsável: Todos os responsáveis").click();
    await daAdministradora.getByRole("radio", {name: "Caio Prado"}).click();
    await expect(cumprir(daAdministradora, "Réplica da Ana")).toHaveCount(0);
    await expect(titulo(daAdministradora, /atrasado/)).toHaveCount(0);
    await expect(cumprir(daAdministradora, "Partilha do Caio")).toBeVisible();
});

test("o calendário junta prazos, audiências e reuniões, mostra o que já passou e filtra por tipo", async ({page}) => {
    await page.setViewportSize(COMPUTADOR);
    const e = await novoEscritorio();
    const {id} = await novoProcesso(e, (await novoCliente(e)).id);
    const passado = em(-40);
    await prazo(e, id, "Juntar certidão", passado);
    await api("POST", `/processos/${id}/compromissos`, e.token, {data: passado, hora: "14:30", titulo: "Conciliação", tipo: "audiencia"});
    await api("POST", `/processos/${id}/compromissos`, e.token, {data: passado, hora: "10:00", titulo: "Conversa inicial", tipo: "reuniao"});
    await api("POST", `/processos/${id}/compromissos`, e.token, {data: passado, hora: "09:00", titulo: "Perícia"});
    await abrirComo(page, e, "/advogado/calendario");
    await expect(botao(page, "Outros")).toHaveCount(0);
    await abrirDia(page, passado);
    for (const texto of ["Audiência, às 14h30", "Reunião, às 10h", "Compromisso, às 9h"]) await expect(page.getByText(texto)).toBeVisible();
    await expect(page.getByText("mais 2")).toBeVisible();

    await botao(page, "Audiências").click();
    await expect(page.getByText("Audiência, às 14h30")).toHaveCount(0);
    await botao(page, "Outros").click();
    await botao(page, "Prazos").click();
    await expect(cumprir(page, "Juntar certidão")).toHaveCount(0);
    await expect(titulo(page, /atrasado/)).toHaveCount(0);
    await expect(page.getByText("Reunião, às 10h")).toBeVisible();
    await botao(page, "Hoje").click();
    await expect(page.getByText("Nada marcado neste dia.")).toBeVisible();
});

test("a audiência marcada na tela do processo entra no calendário com o tipo certo", async ({page}) => {
    const e = await novoEscritorio();
    const {id} = await novoProcesso(e, (await novoCliente(e)).id);
    const data = em(3);
    await abrirComo(page, e, `/advogado/processo/${id}`);
    await botao(page, "Marcar").click();
    await botao(page, "Reunião").click();
    await campo(page, "O que é").fill("Alinhar a proposta");
    await campo(page, "Dia").fill(noCampo(data));
    await campo(page, "Hora").fill("10h");
    await botao(page, "Salvar data").click();
    await expect(page.getByRole("button", {name: /Alinhar a proposta/})).toBeVisible();
    await page.goto("/advogado/calendario");
    await abrirDia(page, data);
    await expect(page.getByText("Reunião, às 10h")).toBeVisible();
});

test("o assistente cria e cumpre prazos, mas não remove", async ({page}) => {
    const e = await novoEscritorio();
    const {id} = await novoProcesso(e, (await novoCliente(e)).id);
    const lia = await novoMembro(e, "assistente", "Lia Rocha");
    await abrirComo(page, lia, `/advogado/prazo?processo=${id}`);
    await campo(page, "O que precisa ser feito").fill("Juntar documentos");
    await campo(page, "Data final").fill(noCampo(hoje));
    await botao(page, "Salvar prazo").click();
    await botao(page, "Editar: Juntar documentos").click();
    await expect(campo(page, "O que precisa ser feito")).toHaveValue("Juntar documentos");
    await expect(botao(page, "Remover prazo")).toHaveCount(0);
    await botao(page, "Voltar").click();
    await cumprir(page, "Juntar documentos").click();
    await expect(page.getByText("Cumprido", {exact: true})).toBeVisible();
});

test("o cliente vê a audiência, mas nunca o prazo", async ({page}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    const antes = (await emailsDe(cliente.email)).length;
    await prazo(e, id, "Estratégia interna", em(2));
    await api("POST", `/processos/${id}/compromissos`, e.token, {data: em(3), hora: "14:00", titulo: "Audiência", tipo: "audiencia"});
    await abrirComo(page, cliente, "/cliente/processos");
    await expect(page.getByText(/Audiência em .*às 14h/)).toBeVisible();
    await expect(page.getByText("Estratégia interna")).toHaveCount(0);
    await page.goto(`/cliente/andamento/andamento?idProcesso=${id}`);
    await expect(page.getByText(/às 14h/).last()).toBeVisible();
    await expect(page.getByText("Estratégia interna")).toHaveCount(0);
    await page.goto("/advogado/calendario");
    await expect(titulo(page, "Olá, Bruno")).toBeVisible();
    await expect(api("GET", `/processos/${id}/prazos`, cliente.token)).rejects.toThrow(/403/);
    expect((await emailsDe(cliente.email)).slice(antes).filter((m) => /Estratégia/.test(m.assunto + m.texto))).toEqual([]);
});

test("com muitos atrasados, aparecem os três mais antigos e o resto só ao pedir", async ({page}) => {
    await page.setViewportSize(CELULAR);
    const e = await novoEscritorio();
    const {id} = await novoProcesso(e, (await novoCliente(e)).id);
    // Longe de hoje, para nenhum aparecer também na lista do dia.
    for (const [i, nome] of ["Quinto", "Quarto", "Terceiro", "Segundo", "Primeiro"].entries()) await prazo(e, id, nome, em(-2 - i));
    await abrirComo(page, e, "/advogado/calendario");
    await expect(titulo(page, "5 prazos atrasados")).toBeVisible();
    for (const nome of ["Primeiro", "Segundo", "Terceiro"]) await expect(cumprir(page, nome)).toBeVisible();
    for (const nome of ["Quarto", "Quinto"]) await expect(cumprir(page, nome)).toHaveCount(0);

    await botao(page, "Ver mais 2").click();
    for (const nome of ["Quarto", "Quinto"]) await expect(cumprir(page, nome)).toBeVisible();
    await botao(page, "Ver menos").click();
    await expect(cumprir(page, "Quinto")).toHaveCount(0);

    // Cumprir um puxa o próximo; com três, não há mais o que abrir.
    await cumprir(page, "Primeiro").click();
    await expect(titulo(page, "4 prazos atrasados")).toBeVisible();
    await expect(cumprir(page, "Quarto")).toBeVisible();
    await expect(botao(page, "Ver mais 1")).toBeVisible();
    await cumprir(page, "Segundo").click();
    await expect(titulo(page, "3 prazos atrasados")).toBeVisible();
    await expect(cumprir(page, "Quinto")).toBeVisible();
    await expect(page.getByRole("button", {name: /^Ver (mais|menos)/})).toHaveCount(0);
});

test("se o servidor cai com o calendário aberto, a tela avisa, não dá o prazo por cumprido e volta ao tentar de novo", async ({page}) => {
    await page.setViewportSize(COMPUTADOR);
    const e = await novoEscritorio();
    const {id} = await novoProcesso(e, (await novoCliente(e)).id);
    await prazo(e, id, "Juntar procuração", em(-2));
    const mesQueVem = new Date(Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), 1)).toISOString().slice(0, 10);
    await prazo(e, id, "Recurso", mesQueVem);
    await abrirComo(page, e, "/advogado/calendario");
    await expect(titulo(page, "1 prazo atrasado")).toBeVisible();

    await page.route("**/api/v1/**", (rota) => rota.abort());
    await cumprir(page, "Juntar procuração").first().click();
    await expect(page.getByText(/Não conseguimos falar com o servidor/).first()).toBeVisible();
    await expect(cumprir(page, "Juntar procuração").first()).toBeVisible();
    await botao(page, "Próximo mês").click();
    await expect(botao(page, "Tentar de novo")).toBeVisible();
    await expect(page.getByText("Nada marcado neste dia.")).toHaveCount(0);
    // O que já estava na tela continua lá.
    await expect(titulo(page, "1 prazo atrasado")).toBeVisible();
    // Tentar com o servidor ainda fora avisa que a lista de atrasados pode estar velha.
    await botao(page, "Tentar de novo").click();
    await expect(page.getByText(/Os prazos atrasados podem estar desatualizados/)).toBeVisible();

    await page.unroute("**/api/v1/**");
    const salvos = (await api("GET", `/processos/${id}/prazos`, e.token)).itens as {titulo: string; cumprido_em: string | null}[];
    expect(salvos.find((p) => p.titulo === "Juntar procuração")!.cumprido_em).toBeNull();
    await botao(page, "Tentar de novo").click();
    await expect(cumprir(page, "Recurso")).toBeVisible();
    await expect(page.getByText(/Os prazos atrasados podem estar desatualizados/)).toHaveCount(0);
    await cumprir(page, "Juntar procuração").click();
    await expect(titulo(page, "1 prazo atrasado")).toHaveCount(0);
});
