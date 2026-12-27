import {abrirComo, api, botao, campo, esperarEmail, expect, linkDo, novoCliente, novoEmail, novoEscritorio, novoProcesso, opcao, outroAparelho, SENHA, test, titulo} from "./apoio";

test("cliente recebe o convite, cria a conta e acompanha o processo", async ({page, browser}) => {
    const e = await novoEscritorio();
    const email = novoEmail("bruno");
    await abrirComo(page, e, "/advogado");

    await botao(page, "Cadastrar cliente").click();
    await campo(page, "Nome completo").fill("Bruno Alves");
    await campo(page, "E-mail").fill(email);
    await botao(page, "Cadastrar cliente").last().click();
    await expect(titulo(page, "Convite enviado")).toBeVisible();

    const doCliente = await outroAparelho(browser);
    await doCliente.goto(linkDo(await esperarEmail(email)));
    await expect(doCliente.getByText(email)).toBeVisible();
    await campo(doCliente, "Nome completo").fill("Bruno Alves");
    await campo(doCliente, "Celular (opcional)").fill("(21) 95555-0202");
    await campo(doCliente, "Crie uma senha").fill(SENHA);
    await campo(doCliente, "Repita a senha").fill(SENHA);
    await botao(doCliente, "Criar conta").click();
    await expect(titulo(doCliente, "Olá, Bruno")).toBeVisible();
    await expect(doCliente.getByText("Nenhum processo por aqui ainda")).toBeVisible();

    await botao(page, "Novo processo").click();
    await campo(page, "Nome do processo").fill("Reclamação trabalhista");
    await opcao(page, "Trabalhista").click();
    await campo(page, "Resumo do caso (opcional)").fill("Cobrança de horas extras.");
    await botao(page, "Criar processo").click();
    await expect(page.getByText("Nenhum andamento ainda.")).toBeVisible();

    const publicar = async (nome: string, quem: string, enviar: string) => {
        await botao(page, "Novo andamento").click();
        await campo(page, "O que aconteceu").fill(nome);
        await opcao(page, quem).click();
        await botao(page, enviar).click();
    };
    await publicar("Defesa apresentada", "Cliente e equipe", "Publicar para o cliente");
    await botao(page, "Voltar ao processo").click();
    await publicar("Estratégia da audiência", "Só a equipe", "Salvar");
    await expect(page.getByText("Só a equipe vê")).toBeVisible();

    await doCliente.reload();
    await doCliente.getByRole("button", {name: /Reclamação trabalhista/}).click();
    await expect(doCliente.getByText("Defesa apresentada")).toBeVisible();
    await expect(doCliente.getByText("Cobrança de horas extras.")).toBeVisible();
    await expect(doCliente.getByText("Estratégia da audiência")).toHaveCount(0);
});

test("andamento novo aparece para o cliente sem recarregar", async ({page}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    await abrirComo(page, cliente, `/cliente/andamento/andamento?idProcesso=${id}`);
    await expect(page.getByText("O escritório ainda não registrou andamentos.")).toBeVisible();
    await api("POST", `/processos/${id}/andamentos`, e.token, {titulo: "Audiência marcada", visivel_cliente: true});
    await expect(page.getByText("Audiência marcada")).toBeVisible();
});

test("um cliente não vê o processo de outro, nem abrindo o endereço", async ({page}) => {
    const e = await novoEscritorio();
    const [dono, outro] = [await novoCliente(e, "Bruno Alves"), await novoCliente(e, "Carla Reis")];
    const {id} = await novoProcesso(e, dono.id, "Inventário da família");
    await abrirComo(page, outro, `/cliente/andamento/andamento?idProcesso=${id}`);
    await expect(titulo(page, "Processo não encontrado")).toBeVisible();
    await botao(page, "Ver meus processos").click();
    await expect(titulo(page, "Olá, Carla")).toBeVisible();
    await expect(page.getByText("Inventário da família")).toHaveCount(0);
});

test("andamento interno é corrigido, publicado e só então aparece para o cliente", async ({page, browser}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    await api("POST", `/processos/${id}/andamentos`, e.token, {titulo: "Acordo em conversa", visivel_cliente: false});
    const doCliente = await outroAparelho(browser);
    await abrirComo(doCliente, cliente, `/cliente/andamento/andamento?idProcesso=${id}`);
    await expect(doCliente.getByText("O escritório ainda não registrou andamentos.")).toBeVisible();

    await abrirComo(page, e, `/advogado/processo/${id}`);
    await page.getByRole("button", {name: /Acordo em conversa/}).click();
    await campo(page, "O que aconteceu").fill("Acordo proposto");
    await campo(page, "Quando").fill("31/02/2026");
    await botao(page, "Salvar").click();
    await expect(page.getByText("Use o formato dia/mês/ano.")).toBeVisible();
    await campo(page, "Quando").fill("01/01/2090");
    await botao(page, "Salvar").click();
    await expect(page.getByText("A data não pode ser no futuro.")).toBeVisible();
    await campo(page, "Quando").fill("05/03/2024");
    await opcao(page, "Cliente e equipe").click();
    await botao(page, "Publicar para o cliente").click();
    await botao(page, "Voltar ao processo").click();
    await expect(page.getByText("Só a equipe vê")).toHaveCount(0);

    await expect(doCliente.getByText("Acordo proposto")).toBeVisible();
    await expect(doCliente.getByText("5 de março de 2024")).toBeVisible();
});

test("o escritório edita o processo, e o cliente vê o que mudou", async ({page, browser}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    await abrirComo(page, e, `/advogado/processo/ficha?id=${id}`);
    await campo(page, "Nome do processo").fill("Ab");
    await botao(page, "Salvar").click();
    await expect(page.getByText("Dê um nome curto ao processo.")).toBeVisible();
    await campo(page, "Nome do processo").fill("Horas extras");
    await campo(page, "Número (opcional)").fill("123");
    await botao(page, "Salvar").click();
    await expect(page.getByText("Número de processo inválido")).toBeVisible();
    await campo(page, "Número (opcional)").fill("");
    await opcao(page, "Cível").click();
    await opcao(page, "Suspenso").click();
    await campo(page, "Resumo do caso (opcional)").fill("Esperando a perícia.");
    await botao(page, "Salvar").click();
    await expect(campo(page, "Nome do processo")).toHaveCount(0);

    const doCliente = await outroAparelho(browser);
    await abrirComo(doCliente, cliente, "/cliente/processos");
    await expect(doCliente.getByText("Cível")).toBeVisible();
    await doCliente.getByRole("button", {name: /Horas extras/}).click();
    await expect(doCliente.getByText("Suspenso").last()).toBeVisible();
    await expect(doCliente.getByText("Esperando a perícia.")).toBeVisible();
});

test("aviso de andamento leva ao processo e deixa de contar como novo", async ({page}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    await abrirComo(page, cliente, "/cliente/processos");
    await expect(botao(page, "Avisos")).toBeVisible();
    await api("POST", `/processos/${id}/andamentos`, e.token, {titulo: "Defesa apresentada", visivel_cliente: true});
    await expect(page.getByText("Novo andamento")).toBeVisible();
    await page.getByRole("button", {name: "Avisos, 1 novos"}).click();
    await expect(titulo(page, "Avisos")).toBeVisible();
    await page.getByRole("button", {name: /Reclamação trabalhista|andamento/i}).last().click();
    await expect(page.getByText("Defesa apresentada")).toBeVisible();
    await page.goto("/cliente/processos");
    await expect(botao(page, "Avisos")).toBeVisible();
    await expect(page.getByText("Novo andamento")).toHaveCount(0);
});
