import {abrirComo, api, botao, campo, emailsDe, esperarEmail, expect, linkDo, novoCliente, novoEmail, novoEscritorio, novoProcesso, outroAparelho, SENHA, sql, test, titulo} from "./apoio";

test("corrigir o e-mail do cliente derruba o convite antigo, e o novo funciona", async ({page, browser}) => {
    const e = await novoEscritorio();
    const [errado, certo] = [novoEmail("errado"), novoEmail("certo")];
    await abrirComo(page, e, "/advogado/cliente/ficha");
    await botao(page, "Cadastrar cliente").click();
    await expect(page.getByText("Digite o nome completo.")).toBeVisible();
    await expect(page.getByText("Digite um e-mail válido.")).toBeVisible();
    await campo(page, "Nome completo").fill("Conceição Araújo");
    await campo(page, "E-mail").fill(errado);
    await botao(page, "Cadastrar cliente").click();
    await expect(titulo(page, "Convite enviado")).toBeVisible();
    const antigo = linkDo(await esperarEmail(errado));

    await botao(page, "Editar cadastro").click();
    await campo(page, "E-mail").fill(certo);
    await botao(page, "Salvar").click();
    await botao(page, "Enviar convite").click();
    await expect(titulo(page, "Convite enviado")).toBeVisible();
    await expect(page.getByText(new RegExp(certo))).not.toHaveCount(0);

    const cliente = await outroAparelho(browser);
    await cliente.goto(antigo);
    await expect(cliente.getByText(/convite (não encontrado|já foi usado ou expirou)/i)).toBeVisible();
    await cliente.goto(linkDo(await esperarEmail(certo)));
    await expect(cliente.getByText(certo)).toBeVisible();

    // A busca não depende dos acentos.
    await page.goto("/advogado/clientes");
    await campo(page, "Buscar").fill("conceicao");
    await expect(page.getByText("Conceição Araújo")).toBeVisible();
    await campo(page, "Buscar").fill("zzz");
    await expect(page.getByText("Nenhum cliente com esse nome ou e-mail.")).toBeVisible();
});

test("cadastrar sem enviar o convite não manda e-mail", async ({page}) => {
    const e = await novoEscritorio();
    const email = novoEmail("cliente");
    await abrirComo(page, e, "/advogado/cliente/ficha");
    await campo(page, "Nome completo").fill("Bruno Alves");
    await campo(page, "E-mail").fill(email);
    await page.getByRole("switch", {name: "Enviar o convite agora"}).click();
    await botao(page, "Cadastrar cliente").click();
    await expect(botao(page, "Enviar convite")).toBeVisible();
    expect(await emailsDe(email)).toHaveLength(0);
});

test("convite vencido avisa e não deixa criar a conta", async ({page}) => {
    const e = await novoEscritorio();
    const email = novoEmail("cliente");
    const {id} = await api("POST", `/escritorios/${e.id}/clientes`, e.token, {nome: "Bruno Alves", email});
    await api("POST", `/escritorios/${e.id}/convites`, e.token, {cliente_id: id});
    await sql(`UPDATE convites SET expira_em = NOW() - INTERVAL '1 hour' WHERE escritorio_id = ${e.id}`);
    await page.goto(linkDo(await esperarEmail(email)));
    await expect(page.getByText("Este convite já foi usado ou expirou")).toBeVisible();
    await expect(page.getByText(email)).toHaveCount(0);
});

test("cliente de dois escritórios usa a mesma conta e vê cada processo no seu", async ({page}) => {
    const lima = await novoEscritorio();
    const moura = await novoEscritorio("Moura Advocacia");
    const bruno = await novoCliente(lima);
    await novoProcesso(lima, bruno.id);
    const {id} = await api("POST", `/escritorios/${moura.id}/clientes`, moura.token, {nome: "Bruno Alves", email: bruno.email});
    await novoProcesso(moura, id, "Compra do apartamento");
    const antes = (await emailsDe(bruno.email)).length;
    await api("POST", `/escritorios/${moura.id}/convites`, moura.token, {cliente_id: id});

    await page.goto(linkDo(await esperarEmail(bruno.email, antes + 1)));
    await botao(page, "Já tenho conta").click();
    await campo(page, "Sua senha").fill("senha-errada");
    await botao(page, "Entrar e aceitar").click();
    await expect(page.getByText("Senha incorreta.")).toBeVisible();
    await campo(page, "Sua senha").fill(SENHA);
    await botao(page, "Entrar e aceitar").click();

    await expect(page.getByText("Você é atendido por 2 escritórios")).toBeVisible();
    for (const texto of ["Lima Advogados", "Moura Advocacia", "Reclamação trabalhista", "Compra do apartamento"]) await expect(page.getByText(texto)).toBeVisible();
    await botao(page, "Meu perfil").click();
    await expect(titulo(page, "Lima Advogados")).toBeVisible();
    await expect(titulo(page, "Moura Advocacia")).toBeVisible();
});

test("quem é da equipe de um escritório e cliente de outro usa os dois lados", async ({page}) => {
    const lima = await novoEscritorio();
    const moura = await novoEscritorio("Moura Advocacia");
    const {id} = await api("POST", `/escritorios/${moura.id}/clientes`, moura.token, {nome: "Ana Lima", email: lima.email});
    await novoProcesso(moura, id, "Compra do apartamento");
    await api("POST", `/escritorios/${moura.id}/convites`, moura.token, {cliente_id: id});
    await api("POST", `/convites/${linkDo(await esperarEmail(lima.email)).split("/").at(-1)}/aceitar`, lima.token);

    await abrirComo(page, lima, "/advogado/escritorio");
    await botao(page, "Ver meus processos como cliente").click();
    await expect(titulo(page, "Olá, Ana")).toBeVisible();
    await page.getByRole("button", {name: /Compra do apartamento/}).click();
    await expect(titulo(page, "Compra do apartamento")).toBeVisible();
    await page.goto("/advogado");
    await expect(titulo(page, "Comece pelo primeiro cliente")).toBeVisible();
});

test("no celular, o cliente incluído passa a ver o processo e o tirado deixa de ver", async ({page, browser}) => {
    const e = await novoEscritorio();
    const bruno = await novoCliente(e);
    const carla = await novoCliente(e, "Carla Reis");
    const {id} = await novoProcesso(e, bruno.id);
    const daCarla = await outroAparelho(browser);
    await abrirComo(daCarla, carla, "/cliente/processos");
    await expect(daCarla.getByText("Nenhum processo por aqui ainda")).toBeVisible();

    await abrirComo(page, e, `/advogado/processo/ficha?id=${id}`);
    await page.getByRole("button", {name: /Carla Reis.*Incluir no processo/}).click();
    await expect(botao(page, "Tirar")).toHaveCount(2);
    await daCarla.reload();
    await expect(daCarla.getByText("Reclamação trabalhista")).toBeVisible();

    await botao(page, "Tirar").nth(1).click();
    await expect(page.getByText("Carla Reis deixa de ver este processo.")).toBeVisible();
    await botao(page, "Sim, tirar").click();
    await expect(botao(page, "Tirar")).toHaveCount(0);
    await daCarla.reload();
    await expect(daCarla.getByText("Nenhum processo por aqui ainda")).toBeVisible();
    await daCarla.goto(`/cliente/andamento/andamento?idProcesso=${id}`);
    await expect(titulo(daCarla, "Processo não encontrado")).toBeVisible();
});
