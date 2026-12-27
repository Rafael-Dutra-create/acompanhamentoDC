import {abrirComo, api, botao, campo, esperarEmail, expect, linkDo, novoCliente, novoEmail, novoEscritorio, novoMembro, novoProcesso, opcao, outroAparelho, SENHA, test, titulo} from "./apoio";

test("a pessoa convidada entra na equipe, muda de papel e perde o acesso ao ser tirada", async ({page, browser}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    const email = novoEmail("caio");
    await abrirComo(page, e, "/advogado/equipe");
    await campo(page, "E-mail").fill("caio");
    await botao(page, "Enviar convite").click();
    await expect(page.getByText("Digite um e-mail válido.")).toBeVisible();
    await campo(page, "E-mail").fill(email);
    await opcao(page, "Assistente").click();
    await botao(page, "Enviar convite").click();
    await expect(page.getByText(/Assistente, vale até/)).toBeVisible();

    const caio = await outroAparelho(browser);
    await caio.goto(linkDo(await esperarEmail(email)));
    await expect(caio.getByText("Seu papel: Assistente")).toBeVisible();
    await campo(caio, "Nome completo").fill("Caio Prado");
    await campo(caio, "Celular (opcional)").fill("(21) 95555-0303");
    await campo(caio, "Crie uma senha").fill(SENHA);
    await campo(caio, "Repita a senha").fill(SENHA);
    await botao(caio, "Criar conta").click();
    await expect(titulo(caio, /Olá, Caio/)).toBeVisible();

    await caio.goto(`/advogado/processo/${id}`);
    await expect(titulo(caio, "Reclamação trabalhista")).toBeVisible();
    await expect(botao(caio, "Editar processo")).toHaveCount(0);

    await page.reload();
    await page.getByRole("button", {name: /Caio Prado/}).click();
    await opcao(page, "Advogado").first().click();
    await expect(page.getByRole("button", {name: /Caio Prado.*Advogado/})).toBeVisible();
    await caio.reload();
    await expect(botao(caio, "Editar processo")).toBeVisible();

    await botao(page, "Tirar da equipe").click();
    await botao(page, "Tirar").click();
    await expect(page.getByRole("button", {name: /Caio Prado/})).toHaveCount(0);
    await caio.goto(`/advogado/processo/${id}`);
    await expect(caio).toHaveURL(/\/cliente\/processos/);
    await expect(caio.getByText("Reclamação trabalhista")).toHaveCount(0);
});

test("o assistente registra só para a equipe e não abre o que é do administrador", async ({page}) => {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    const assistente = await novoMembro(e, "assistente", "Caio Prado");
    await api("POST", `/processos/${id}/andamentos`, e.token, {titulo: "Defesa apresentada", visivel_cliente: true});

    await abrirComo(page, assistente, `/advogado/processo/${id}`);
    await expect(page.getByText("Nenhuma audiência ou reunião marcada.")).toBeVisible();
    await expect(botao(page, "Marcar")).toHaveCount(0);
    // O que o cliente já vê não abre para edição.
    await expect(page.getByText("Defesa apresentada")).toBeVisible();
    await expect(page.getByRole("button", {name: /Defesa apresentada/})).toHaveCount(0);
    await botao(page, "Novo andamento").click();
    await expect(page.getByText(/Só a equipe vai ver\./)).toBeVisible();
    await expect(opcao(page, "Cliente e equipe")).toHaveCount(0);
    await campo(page, "O que aconteceu").fill("Liguei para o cartório");
    await botao(page, "Salvar").click();
    await expect(page.getByText("Só a equipe vê")).toBeVisible();

    await page.goto(`/advogado/cliente/${cliente.id}`);
    await expect(botao(page, "Conversar")).toBeVisible();
    await expect(botao(page, "Novo processo")).toHaveCount(0);
    for (const rota of ["equipe", "marca", `processo/ficha?id=${id}`]) {
        await page.goto(`/advogado/${rota}`);
        await expect(titulo(page, /Olá, Caio/)).toBeVisible();
    }
    await page.goto("/advogado/escritorio");
    await expect(page.getByText(e.emailDocumentos)).toBeVisible();
    await expect(botao(page, "Gerenciar equipe")).toHaveCount(0);
    await expect(campo(page, "E-mail que recebe os documentos")).toHaveCount(0);
});

test("convite cancelado ou vencido não abre conta", async ({page, browser}) => {
    const e = await novoEscritorio();
    const email = novoEmail("caio");
    await api("POST", `/escritorios/${e.id}/convites`, e.token, {email, papel: "advogado"});
    const link = linkDo(await esperarEmail(email));
    await abrirComo(page, e, "/advogado/equipe");
    await botao(page, "Cancelar").click();
    await expect(titulo(page, "Convidar para a equipe")).toBeVisible();
    await expect(page.getByText(email)).toHaveCount(0);

    const caio = await outroAparelho(browser);
    await caio.goto(link);
    await expect(caio.getByText(/convite (não encontrado|já foi usado ou expirou)/i)).toBeVisible();
    await campo(caio, "Nome completo").fill("Caio Prado");
    await campo(caio, "Celular (opcional)").fill("(21) 95555-0303");
    await campo(caio, "Crie uma senha").fill(SENHA);
    await campo(caio, "Repita a senha").fill(SENHA);
    await botao(caio, "Criar conta").click();
    await expect(titulo(caio, "Criar conta")).toBeVisible();
    await expect(caio).toHaveURL(/register|convites/);
});

test("quem trabalha em dois escritórios troca de um para o outro sem misturar os clientes", async ({page}) => {
    const lima = await novoEscritorio();
    const moura = await novoEscritorio("Moura Advocacia");
    await novoCliente(lima, "Bruno Alves");
    await novoCliente(moura, "Carla Reis");
    const caio = await novoMembro(lima, "advogado", "Caio Prado");
    await novoMembro(moura, "assistente", caio);

    await abrirComo(page, caio, "/advogado/clientes");
    await expect(page.getByText("Bruno Alves")).toBeVisible();
    await expect(page.getByText("Carla Reis")).toHaveCount(0);
    await page.getByRole("tab", {name: /Escritório/}).click();
    await opcao(page, "Moura Advocacia").click();
    await expect(titulo(page, "Moura Advocacia")).toBeVisible();
    await expect(page.getByText(moura.emailDocumentos)).toBeVisible();
    await page.getByRole("tab", {name: /Clientes/}).click();
    await expect(page.getByText("Carla Reis")).toBeVisible();
    await expect(page.getByText("Bruno Alves")).toHaveCount(0);
});

test("um escritório não abre o cliente, o processo nem a conversa de outro", async ({page}) => {
    const lima = await novoEscritorio();
    const cliente = await novoCliente(lima);
    const {id} = await novoProcesso(lima, cliente.id, "Inventário da família");
    const conversa = await api("POST", "/conversas", cliente.token, {cliente_id: cliente.id, processo_id: id});
    await api("POST", `/conversas/${conversa.id}/mensagens`, cliente.token, {client_msg_id: crypto.randomUUID(), tipo: "texto", texto: "Isto é segredo"});
    const moura = await novoEscritorio("Moura Advocacia");

    await abrirComo(page, moura, "/advogado");
    for (const rota of [`processo/${id}`, `processo/documentos?id=${id}`, `processo/ficha?id=${id}`, `cliente/${cliente.id}`, `conversa?id=${conversa.id}`]) {
        await page.goto(`/advogado/${rota}`);
        await expect(botao(page, "Tentar de novo"), rota).toBeVisible();
        await expect(page.getByText(/Inventário da família|Bruno Alves|segredo/), rota).toHaveCount(0);
    }
});
