import {abrirComo, api, botao, campo, emailsDe, expect, linkDo, novoCliente, novoEmail, novoEscritorio, novoMembro, novoProcesso, outroAparelho, test, titulo} from "./apoio";

test("a pessoa corrige o próprio nome e celular, e o erro ao salvar não perde o que digitou", async ({page}) => {
    const cliente = await novoCliente(await novoEscritorio());
    await abrirComo(page, cliente, "/cliente/perfil");
    await botao(page, "Editar meus dados").click();
    await campo(page, "Nome completo").fill("Bo");
    await campo(page, "Celular (opcional)").fill("9555");
    await botao(page, "Salvar").click();
    await expect(page.getByText("Digite o nome completo.")).toBeVisible();
    await expect(page.getByText("Digite o celular com DDD.")).toBeVisible();

    await campo(page, "Nome completo").fill("Bruno Alves Neto");
    await campo(page, "Celular (opcional)").fill("(21) 95555-0999");
    await page.route("**/api/v1/me", (rota) => rota.abort());
    await botao(page, "Salvar").click();
    await expect(page.getByText(/Não conseguimos falar com o servidor/)).toBeVisible();
    await expect(campo(page, "Nome completo")).toHaveValue("Bruno Alves Neto");
    await page.unroute("**/api/v1/me");
    await botao(page, "Salvar").click();
    await expect(botao(page, "Editar meus dados")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Bruno Alves Neto")).toBeVisible();
    await expect(page.getByText("(21) 95555-0999")).toBeVisible();

    // Sem celular também vale.
    await botao(page, "Editar meus dados").click();
    await campo(page, "Celular (opcional)").fill("");
    await botao(page, "Salvar").click();
    await expect(botao(page, "Editar meus dados")).toBeVisible();
    expect((await api("GET", "/me", cliente.token)).telefone ?? "").toBe("");
});

test("pelo celular, o administrador muda nome e telefone do escritório, e o cliente vê", async ({page, browser}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    await abrirComo(page, e, "/advogado/escritorio");
    await campo(page, "Nome do escritório").fill("Li");
    await botao(page, "Salvar nome").click();
    await expect(page.getByText("Digite o nome do escritório.")).toBeVisible();
    await campo(page, "Nome do escritório").fill("Lima e Moura Advogados");
    await botao(page, "Salvar nome").click();
    await expect(titulo(page, "Lima e Moura Advogados")).toBeVisible();
    await expect(botao(page, "Salvar nome")).toHaveCount(0);
    await campo(page, "Telefone").fill("3555");
    await botao(page, "Salvar telefone").click();
    await expect(page.getByText("Digite o telefone com DDD.")).toBeVisible();
    await campo(page, "Telefone").fill("(21) 3555-0999");
    await botao(page, "Salvar telefone").click();
    await expect(botao(page, "Salvar telefone")).toHaveCount(0);

    const doCliente = await outroAparelho(browser);
    await abrirComo(doCliente, cliente, "/cliente/perfil");
    await expect(titulo(doCliente, "Lima e Moura Advogados")).toBeVisible();
    await expect(doCliente.getByText("(21) 3555-0999")).toBeVisible();
});

test("o cliente desativado perde o acesso, e volta a ver tudo quando é reativado", async ({page, browser}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    await novoProcesso(e, cliente.id);
    const doCliente = await outroAparelho(browser);
    await abrirComo(doCliente, cliente, "/cliente/processos");
    await expect(doCliente.getByText("Reclamação trabalhista")).toBeVisible();

    await abrirComo(page, e, `/advogado/cliente/${cliente.id}`);
    await botao(page, "Desativar cliente").click();
    await expect(titulo(page, "Desativar Bruno Alves?")).toBeVisible();
    await botao(page, "Voltar").last().click();
    await expect(titulo(page, "Desativar Bruno Alves?")).toHaveCount(0);
    await botao(page, "Desativar cliente").click();
    await botao(page, "Sim, desativar").click();
    await expect(titulo(page, "Cliente inativo")).toBeVisible();
    await expect(botao(page, "Conversar")).toHaveCount(0);
    await doCliente.reload();
    await expect(titulo(doCliente, "Olá, Bruno")).toBeVisible();
    await expect(doCliente.getByText("Reclamação trabalhista")).toHaveCount(0);

    await botao(page, "Reativar cliente").click();
    await expect(botao(page, "Conversar")).toBeVisible();
    await doCliente.reload();
    await expect(doCliente.getByText("Reclamação trabalhista")).toBeVisible();
});

test("no computador, desativar atualiza a lista e derruba o convite; o assistente não vê o botão", async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    const e = await novoEscritorio();
    const email = novoEmail("cliente");
    const {id} = await api("POST", `/escritorios/${e.id}/clientes`, e.token, {nome: "Carla Reis", email});
    await api("POST", `/escritorios/${e.id}/convites`, e.token, {cliente_id: id});
    const assistente = await novoMembro(e, "assistente", "Caio Prado");
    await expect.poll(async () => (await emailsDe(email)).length).toBe(1);

    await abrirComo(page, assistente, `/advogado/cliente/${id}`);
    await expect(titulo(page, "Convite enviado")).toBeVisible();
    await expect(botao(page, "Desativar cliente")).toHaveCount(0);
    await abrirComo(page, e, `/advogado/cliente/${id}`);
    await botao(page, "Desativar cliente").click();
    await botao(page, "Sim, desativar").click();
    await expect(page.getByText("Inativo", {exact: true})).toBeVisible();
    await page.goto(linkDo((await emailsDe(email))[0]));
    await expect(page.getByText(/convite (não encontrado|já foi usado ou expirou)/i)).toBeVisible();
});

test("endereço que não existe explica e leva ao início; a aba tem o nome do site", async ({page}) => {
    await page.goto("/isto/nao/existe");
    await expect(titulo(page, "Página não encontrada")).toBeVisible();
    await expect(page).toHaveTitle("Acompanhamento DC");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await botao(page, "Ir para o início").click();
    await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
    await expect(page).toHaveTitle("Acompanhamento DC");
});
