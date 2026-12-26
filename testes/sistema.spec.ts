import {abrirComo, api, botao, campo, entrar, expect, novaAdministracao, novoCliente, novoEmail, novoEscritorio, novoMembro, opcao, outroAparelho, SENHA, sql, test, titulo, vencerHa} from "./apoio";

test("quem administra o sistema entra no painel dele, e ninguém mais entra lá", async ({page, browser}) => {
    const adm = await novaAdministracao();
    await page.goto("/sistema/contas");
    // Sem estar na conta, passa pela entrada e volta para a tela pedida.
    await entrar(page, "Sou do escritório", adm.email, SENHA);
    await expect(titulo(page, "Contas")).toBeVisible();
    await page.goto("/");
    await expect(titulo(page, "Administração do sistema")).toBeVisible();
    await expect(page.getByText("Recebido neste mês")).toBeVisible();
    await botao(page, "Sair").click();
    await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
    await entrar(page, "Sou cliente", adm.email, SENHA);
    await expect(titulo(page, "Administração do sistema")).toBeVisible();

    const e = await novoEscritorio();
    const doEscritorio = await outroAparelho(browser);
    await abrirComo(doEscritorio, e, "/sistema");
    await expect(titulo(doEscritorio, "Olá, Ana")).toBeVisible();
    const doCliente = await outroAparelho(browser);
    await abrirComo(doCliente, await novoCliente(e), "/sistema/escritorios");
    await expect(titulo(doCliente, "Olá, Bruno")).toBeVisible();
    await expect(api("GET", "/plataforma/resumo", e.token)).rejects.toThrow("403");
});

test("bloquear tira o acesso da equipe na hora, e desbloquear devolve; o motivo fica guardado", async ({page, browser}) => {
    const adm = await novaAdministracao();
    const e = await novoEscritorio(`Bloqueio ${novoEmail("x").slice(2, 10)}`);
    const equipe = await outroAparelho(browser);
    await abrirComo(equipe, e, "/assinatura");
    await expect(equipe.getByText("Em teste")).toBeVisible();

    await abrirComo(page, adm, "/sistema/escritorios");
    await campo(page, "Buscar").fill(e.email);
    await page.getByRole("button", {name: new RegExp(e.escritorio)}).click();
    await expect(titulo(page, e.escritorio)).toBeVisible();
    await expect(page.getByText(e.email)).toBeVisible();
    await botao(page, "Bloquear").click();
    await botao(page, "Sim, bloquear").click();
    await expect(page.getByText("Escreva o motivo.")).toBeVisible();
    await campo(page, "Motivo").fill("Suspeita de fraude");
    await botao(page, "Sim, bloquear").click();
    await expect(page.getByText("A equipe está sem acesso.")).toBeVisible();
    await expect(page.getByText("Bloqueou", {exact: true})).toBeVisible();
    await expect(page.getByText("Suspeita de fraude", {exact: true})).toBeVisible();
    await equipe.reload();
    await expect(equipe.getByText(/bloqueado pela administração do sistema/)).toBeVisible();
    // O motivo é interno: o escritório não o recebe.
    await expect(equipe.getByText(/fraude/)).toHaveCount(0);
    await expect(api("GET", `/escritorios/${e.id}/clientes`, e.token)).rejects.toThrow("402");

    await botao(page, "Desbloquear").click();
    await campo(page, "Motivo").fill("Documentos conferidos");
    await botao(page, "Sim, desbloquear").click();
    await expect(page.getByText("Funcionando normalmente.")).toBeVisible();
    await api("GET", `/escritorios/${e.id}/clientes`, e.token);
});

test("no computador, dá cortesia, tira e registra um pagamento recebido por fora", async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    const adm = await novaAdministracao();
    const e = await novoEscritorio();
    await abrirComo(page, adm, `/sistema/escritorio/${e.id}`);
    await botao(page, "Dar cortesia").click();
    await campo(page, "Motivo").fill("Parceiro");
    await botao(page, "Sim, dar cortesia").click();
    await expect(page.getByText("Usa tudo sem pagar.")).toBeVisible();
    expect((await api("GET", `/escritorios/${e.id}/assinatura`, e.token)).cortesia).toBe(true);
    await botao(page, "Tirar cortesia").click();
    await campo(page, "Motivo").fill("Fim da parceria");
    await botao(page, "Sim, tirar").click();
    await expect(page.getByText("Funcionando normalmente.")).toBeVisible();

    await botao(page, "Registrar pagamento").click();
    await opcao(page, "Essencial").click();
    await campo(page, "Valor (opcional)").fill("abc");
    await botao(page, "Salvar pagamento").click();
    await expect(page.getByText("Digite assim: 79,90.")).toBeVisible();
    await expect(page.getByText("Digite o código do comprovante.")).toBeVisible();
    await campo(page, "Valor (opcional)").fill("1.250,50");
    await campo(page, "Código do comprovante").fill(`comprovante-${e.id}`);
    await botao(page, "Salvar pagamento").click();
    await expect(page.getByText("Mensalidade Essencial")).toBeVisible();
    await expect(page.getByText(/1\.250,50/)).toBeVisible();
    expect(await sql(`SELECT valor_centavos || ' ' || origem FROM cobrancas WHERE escritorio_id = ${e.id}`)).toBe("125050 manual");
    expect((await api("GET", `/escritorios/${e.id}/assinatura`, e.token)).situacao).toBe("ativo");

    // O mesmo comprovante não conta duas vezes, e o que foi digitado continua lá.
    await botao(page, "Registrar pagamento").click();
    await campo(page, "Código do comprovante").fill(`comprovante-${e.id}`);
    await botao(page, "Salvar pagamento").click();
    await expect(page.getByText(/já (foi )?registrado/i)).toBeVisible();
    await expect(campo(page, "Código do comprovante")).toHaveValue(`comprovante-${e.id}`);
});

test("a lista de escritórios filtra por situação", async ({page}) => {
    const adm = await novaAdministracao();
    const marca = novoEmail("x").slice(2, 10);
    const [emTeste, atrasado] = [await novoEscritorio(`${marca} em teste`), await novoEscritorio(`${marca} atrasado`)];
    await api("POST", `/plataforma/escritorios/${atrasado.id}/pagamentos`, adm.token, {referencia: marca, metodo: "pix"});
    await vencerHa(atrasado.id, 3);
    await abrirComo(page, adm, "/sistema/escritorios");
    await campo(page, "Buscar").fill(marca);
    await expect(page.getByText(emTeste.escritorio)).toBeVisible();
    await expect(page.getByText(atrasado.escritorio)).toBeVisible();
    await opcao(page, "Atrasados").click();
    await expect(page.getByText(emTeste.escritorio)).toHaveCount(0);
    await expect(page.getByText(atrasado.escritorio)).toBeVisible();
    await campo(page, "Buscar").fill(`${marca} nada`);
    await expect(page.getByText("Nenhum escritório encontrado.")).toBeVisible();
});

test("a lista vem aos poucos, e ver mais traz o resto sem repetir", async ({page}) => {
    const adm = await novaAdministracao();
    const marca = novoEmail("x").slice(2, 10);
    await sql(`INSERT INTO users (name, email, password_hash) SELECT 'Pessoa ' || n, '${marca}.' || n || '@exemplo.com', 'x' FROM generate_series(1, 53) n`);
    await abrirComo(page, adm, "/sistema/contas");
    // A lista geral começa pelas mesmas pessoas: sem esperar a busca, o clique cairia nela.
    const buscou = page.waitForResponse((r) => r.url().includes(`busca=${marca}`));
    await campo(page, "Buscar").fill(marca);
    await buscou;
    const pessoas = page.getByText(new RegExp(`^${marca}\\.\\d+@`));
    await expect(pessoas).toHaveCount(50);
    await botao(page, "Ver mais").click();
    await expect(pessoas).toHaveCount(53);
    await expect(botao(page, "Ver mais")).toHaveCount(0);
    expect(new Set(await pessoas.allTextContents()).size).toBe(53);
});

test("desativar uma conta derruba a pessoa na hora, e reativar deixa entrar de novo", async ({page, browser}) => {
    const adm = await novaAdministracao();
    const e = await novoEscritorio("Prado Advogados");
    const pessoa = await novoMembro(e, "advogado", "Davi Prado");
    const dela = await outroAparelho(browser);
    await abrirComo(dela, pessoa, "/advogado");
    await expect(titulo(dela, "Olá, Davi")).toBeVisible();

    await abrirComo(page, adm, "/sistema/contas");
    await campo(page, "Buscar").fill(pessoa.email);
    // Enquanto a busca não chega, a lista ainda mostra os outros.
    await expect(page.getByText("Trabalha em Prado Advogados")).toHaveCount(1);
    await botao(page, "Desativar Davi Prado").click();
    await campo(page, "Motivo").fill("Pedido do escritório");
    await botao(page, "Sim, desativar").click();
    await expect(page.getByText("Motivo: Pedido do escritório")).toBeVisible();
    await dela.reload();
    await expect(titulo(dela, "Seu processo, sem juridiquês")).toBeVisible();

    await botao(page, "Reativar Davi Prado").click();
    await campo(page, "Motivo").fill("Engano");
    await botao(page, "Sim, reativar").click();
    await expect(botao(page, "Desativar Davi Prado")).toBeVisible();
    await entrar(dela, "Sou do escritório", pessoa.email, SENHA);
    await expect(titulo(dela, "Olá, Davi")).toBeVisible();

    // A própria administração não pode se trancar para fora.
    await campo(page, "Buscar").fill(adm.email);
    await botao(page, `Desativar ${adm.nome}`).click();
    await campo(page, "Motivo").fill("Teste");
    await botao(page, "Sim, desativar").click();
    await expect(page.getByText(/não pode ser desativado por aqui/)).toBeVisible();
});
