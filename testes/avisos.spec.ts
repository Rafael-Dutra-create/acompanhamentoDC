import {abrirComo, adiantarAvisos, api, botao, campo, emailsDe, Escritorio, expect, linkDo, novoCliente, novoEscritorio, novoProcesso, SENHA, test, titulo} from "./apoio";

const ano = new Date().getFullYear() + 1;

/** Espera o aviso com este assunto, já sem a demora. */
async function esperarAviso(e: Escritorio, para: string, assunto: RegExp) {
    await adiantarAvisos(e.id);
    const achar = async () => (await emailsDe(para)).filter((m) => assunto.test(m.assunto));
    await expect.poll(async () => (await achar()).length, {message: `aviso ${assunto}`, timeout: 15_000}).toBe(1);
    return (await achar())[0];
}

async function preparar() {
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    const {id} = await novoProcesso(e, cliente.id);
    return {e, cliente, id};
}

const mandar = (conversaId: number, token: string, texto: string) =>
    api("POST", `/conversas/${conversaId}/mensagens`, token, {client_msg_id: crypto.randomUUID(), tipo: "texto", texto});

test("o e-mail de andamento guarda o sigilo e, depois da senha, abre o processo certo", async ({page}) => {
    const {e, cliente, id} = await preparar();
    await novoProcesso(e, cliente.id, "Compra do apartamento");
    await api("POST", `/processos/${id}/andamentos`, e.token, {titulo: "Acordo de dez mil", visivel_cliente: true});
    const email = await esperarAviso(e, cliente.email, /andamento novo/);
    expect(email.html).toContain("Reclamação trabalhista");
    expect(email.texto + email.html).not.toContain("dez mil");

    // O botão do e-mail leva ao mesmo lugar que o endereço escrito no texto.
    await page.setContent(email.html);
    const link = linkDo(email);
    await expect(page.getByRole("link", {name: "Ver o andamento"})).toHaveAttribute("href", link);
    await page.goto(link);
    await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
    await campo(page, "E-mail").fill(cliente.email);
    await campo(page, "Senha").fill(SENHA);
    await botao(page, "Entrar").click();
    await expect(titulo(page, "Reclamação trabalhista")).toBeVisible();
    await expect(page.getByText("Acordo de dez mil")).toBeVisible();
});

test("o cliente desliga um aviso pelo link do e-mail, e só ele para de chegar", async ({page}) => {
    const {e, cliente, id} = await preparar();
    await api("POST", `/processos/${id}/compromissos`, e.token, {data: `${ano}-02-04`, hora: "14:00", titulo: "Audiência"});
    const marcada = await esperarAviso(e, cliente.email, /marcada para 4 de fevereiro/);
    await page.setContent(marcada.html);
    const perfil = await page.getByRole("link", {name: "Escolher quais avisos quero receber"}).getAttribute("href");
    await abrirComo(page, cliente, perfil!);
    const andamentos = page.getByRole("switch", {name: "Andamentos"});
    await expect(andamentos).toBeChecked();

    // Se não der para salvar, o botão volta e a tela avisa.
    await page.route("**/preferencias", (rota) => rota.abort());
    await andamentos.click();
    await expect(page.getByText(/Não conseguimos falar com o servidor/)).toBeVisible();
    await expect(andamentos).toBeChecked();
    await page.unroute("**/preferencias");
    await Promise.all([page.waitForResponse((r) => r.request().method() === "PATCH" && r.ok()), andamentos.click()]);
    await page.reload();
    await expect(page.getByRole("switch", {name: "Mensagens"})).toBeChecked();
    await expect(andamentos).not.toBeChecked();

    await api("POST", `/processos/${id}/andamentos`, e.token, {titulo: "Defesa apresentada", visivel_cliente: true});
    const {itens} = await api("GET", `/processos/${id}/compromissos`, e.token);
    await api("PATCH", `/compromissos/${itens[0].id}`, e.token, {data: `${ano}-02-11`});
    expect((await esperarAviso(e, cliente.email, /mudou para 11 de fevereiro/)).texto).toContain("Antes era 4 de fevereiro");
    await api("DELETE", `/compromissos/${itens[0].id}`, e.token);
    await esperarAviso(e, cliente.email, /desmarcada/);
    expect((await emailsDe(cliente.email)).filter((m) => /andamento/i.test(m.assunto))).toHaveLength(0);
});

test("mensagem sem resposta chama o escritório, e o link abre a conversa depois da senha", async ({page}) => {
    const {e, cliente, id} = await preparar();
    const conversa = await api("POST", "/conversas", cliente.token, {cliente_id: cliente.id, processo_id: id});
    await mandar(conversa.id, cliente.token, "Preciso levar testemunha?");
    const email = await esperarAviso(e, e.email, /Bruno Alves espera sua resposta/);
    expect(email.texto + email.html).not.toContain("testemunha");
    await page.goto(linkDo(email));
    await expect(page.getByRole("radio", {name: "Sou do escritório"})).toBeChecked();
    await campo(page, "E-mail").fill(e.email);
    await campo(page, "Senha").fill(SENHA);
    await botao(page, "Entrar").click();
    await expect(page.getByText("Preciso levar testemunha?")).toBeVisible();
});

test("mensagem que o cliente já leu na tela não vira e-mail", async ({page}) => {
    const {e, cliente, id} = await preparar();
    const lida = await api("POST", "/conversas", e.token, {cliente_id: cliente.id, processo_id: id});
    const geral = await api("POST", "/conversas", e.token, {cliente_id: cliente.id});
    await mandar(lida.id, e.token, "Leve o RG.");
    await mandar(geral.id, e.token, "Feliz ano novo.");
    await abrirComo(page, cliente, `/cliente/conversa?id=${lida.id}`);
    await expect(page.getByText("Leve o RG.")).toBeVisible();
    await expect.poll(async () => (await api("GET", `/conversas/${lida.id}`, cliente.token)).nao_lidas).toBe(0);
    await page.goto("about:blank");
    expect(linkDo(await esperarAviso(e, cliente.email, /mensagem para você/))).toContain(`id=${geral.id}`);
});

test("quem sai pelo botão não deixa o endereço anterior para a próxima pessoa", async ({page}) => {
    const {cliente} = await preparar();
    await abrirComo(page, cliente, "/cliente/perfil");
    await botao(page, "Sair").click();
    await expect(titulo(page, "Seu processo, sem juridiquês")).toBeVisible();
    expect(page.url()).not.toContain("volta");
    // Endereço de fora é ignorado.
    await page.goto("/login?volta=//exemplo.com");
    await campo(page, "E-mail").fill(cliente.email);
    await campo(page, "Senha").fill(SENHA);
    await botao(page, "Entrar").click();
    await expect(page).toHaveURL(/localhost:8081\/cliente\/processos/);
});
