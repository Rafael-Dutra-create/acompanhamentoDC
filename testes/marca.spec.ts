import type {Page} from "@playwright/test";
import {abrirComo, api, botao, campo, esperarEmail, expect, linkDo, novoCliente, novoEmail, novoEscritorio, opcao, outroAparelho, test} from "./apoio";

const png = async (page: Page, cor: string) => Buffer.from((await page.evaluate((c) => {
    const tela = document.createElement("canvas");
    [tela.width, tela.height] = [600, 160];
    const pincel = tela.getContext("2d")!;
    pincel.fillStyle = c;
    pincel.font = "bold 90px serif";
    pincel.fillText("LIMA adv", 10, 110);
    return tela.toDataURL("image/png");
}, cor)).split(",")[1], "base64");

async function escolher(page: Page, nomeDoBotao: string, name: string, mimeType: string, buffer: Buffer) {
    const janela = page.waitForEvent("filechooser");
    await botao(page, nomeDoBotao).click();
    await (await janela).setFiles({name, mimeType, buffer});
}

/** Quantos logos apareceram de verdade, com a imagem aberta. */
const logos = (page: Page) => page.locator('img[alt="Lima Advogados"], [aria-label="Lima Advogados"] img').evaluateAll((imagens) =>
    new Set(imagens.filter((i) => (i as HTMLImageElement).naturalWidth === 600 && i.getClientRects().length > 0).map((i) => {
        const {x, y} = i.getBoundingClientRect();
        return `${x},${y}`;
    })).size);

test("o logo em PNG aparece no menu, para o cliente e no convite, e pode ser tirado", async ({page, browser}) => {
    await page.setViewportSize({width: 1440, height: 900});
    const e = await novoEscritorio();
    const cliente = await novoCliente(e);
    await abrirComo(page, e, "/advogado/marca");
    await expect(botao(page, "Salvar marca")).toBeDisabled();

    await escolher(page, "Enviar PNG", "logo.jpg", "image/jpeg", Buffer.from("x"));
    await expect(page.getByText("O logo precisa ser um arquivo PNG.")).toBeVisible();
    await escolher(page, "Enviar PNG", "logo.png", "image/png", Buffer.alloc(2 * 1024 * 1024 + 1));
    await expect(page.getByText("O arquivo passa de 2 MB. Envie um menor.")).toBeVisible();
    await expect(botao(page, "Salvar marca")).toBeDisabled();

    // Quem sai sem salvar não muda nada.
    const amarelo = await png(page, "#F4CB74");
    await escolher(page, "Enviar PNG", "logo.png", "image/png", amarelo);
    await expect.poll(() => logos(page)).toBe(2);
    await page.getByRole("link", {name: "Início"}).click();
    await expect.poll(() => logos(page)).toBe(0);

    await page.goto("/advogado/marca");
    await escolher(page, "Enviar PNG", "logo.png", "image/png", amarelo);
    await opcao(page, "Verde").click();
    await botao(page, "Salvar marca").click();
    await expect(botao(page, "Salvar marca")).toBeDisabled();
    await expect(botao(page, "Tirar logo")).toBeEnabled();
    await page.reload();
    await expect.poll(() => logos(page)).toBe(2);
    const salvo = (await api("GET", "/me", e.token)).escritorios[0];
    expect(salvo).toMatchObject({marca: "verde", logo: expect.stringMatching(/^\/logos\//)});

    const celular = await outroAparelho(browser);
    await celular.setViewportSize({width: 412, height: 900});
    await abrirComo(celular, cliente, "/cliente/processos");
    await expect.poll(() => logos(celular)).toBe(1);

    const email = novoEmail("convidado");
    const {id} = await api("POST", `/escritorios/${e.id}/clientes`, e.token, {nome: "Carla Reis", email});
    await api("POST", `/escritorios/${e.id}/convites`, e.token, {cliente_id: id});
    const convidada = await outroAparelho(browser);
    await convidada.setViewportSize({width: 412, height: 900});
    await convidada.goto(linkDo(await esperarEmail(email)));
    await expect(campo(convidada, "Nome completo")).toBeVisible();
    await expect.poll(() => logos(convidada)).toBe(1);

    // Também pelo celular do escritório.
    const doEscritorio = await outroAparelho(browser);
    await doEscritorio.setViewportSize({width: 412, height: 900});
    await abrirComo(doEscritorio, e, "/advogado/marca");
    await escolher(doEscritorio, "Trocar logo", "novo.png", "image/png", await png(doEscritorio, "#FFFFFF"));
    await expect.poll(() => logos(doEscritorio)).toBe(1);
    await botao(doEscritorio, "Salvar marca").click();
    await expect.poll(async () => (await api("GET", "/me", e.token)).escritorios[0].logo).not.toBe(salvo.logo);
    await expect(doEscritorio).not.toHaveURL(/marca/);

    await page.goto("/advogado/marca");
    await expect.poll(() => logos(page)).toBe(2);
    await botao(page, "Tirar logo").click();
    await expect.poll(() => logos(page)).toBe(0);
    await botao(page, "Salvar marca").click();
    await expect.poll(async () => (await api("GET", "/me", e.token)).escritorios[0].logo).toBeNull();
    await celular.reload();
    await expect(celular.getByText("Lima Advogados")).toBeVisible();
    expect(await logos(celular)).toBe(0);
});
