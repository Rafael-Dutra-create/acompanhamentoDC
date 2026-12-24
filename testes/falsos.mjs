// Faz o papel do Asaas, do servidor de e-mail e do push do Expo. Nada sai daqui
// para a internet. A API divide a rede com este processo, por isso o "localhost".
import {Buffer} from "node:buffer";
import {createServer} from "node:http";
import {createServer as createTcp} from "node:net";

const CHAVE = process.env.ASAAS_API_KEY;
const TOKEN = process.env.ASAAS_WEBHOOK_TOKEN;
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const PREFIXOS = {customers: "cus", subscriptions: "sub", payments: "pay", checkouts: "chk", installments: "ins"};

let n = 0;
const itens = new Map();
const emails = [];
/** Endereços que o servidor de e-mail recusa. */
const recusados = new Set();

const hoje = () => new Date().toLocaleDateString("sv-SE", {timeZone: "America/Sao_Paulo"});
const maisMeses = (dia, meses) => {
    const [a, m, d] = dia.split("-").map(Number);
    const ultimo = new Date(Date.UTC(a, m + meses, 0)).getUTCDate();
    return new Date(Date.UTC(a, m - 1 + meses, Math.min(d, ultimo))).toISOString().slice(0, 10);
};

function novo(prefixo, dados) {
    const item = {...dados, id: `${prefixo}_${String(++n).padStart(6, "0")}`, deleted: false};
    if (prefixo === "pay") {
        item.status ??= "PENDING";
        item.originalDueDate ??= item.dueDate;
        item.invoiceUrl = `http://api:9000/fatura/${item.id}`;
    }
    itens.set(item.id, item);
    return item;
}

const doTipo = (prefixo) => [...itens.values()].filter((i) => i.id.startsWith(prefixo)).reverse();
const abertas = (sub) => doTipo("pay").filter((p) => p.subscription === sub.id && ["PENDING", "OVERDUE"].includes(p.status));

async function avisar(evento, nome, recurso) {
    const resposta = await fetch("http://localhost:8080/api/v1/webhooks/asaas", {
        method: "POST",
        headers: {"Content-Type": "application/json", "asaas-access-token": TOKEN},
        body: JSON.stringify({id: `evt_${++n}`, event: evento, [nome]: recurso}),
    });
    if (!resposta.ok) throw new Error(`a API recusou o aviso: ${resposta.status}`);
}

/** Paga uma cobrança, ou o checkout do cartão no número de parcelas pedido. */
async function pagar(id, parcelas = 1) {
    const item = itens.get(id);
    if (!item) throw new Error(`${id} não existe`);
    const pago = {confirmedDate: hoje(), paymentDate: hoje()};
    if (id.startsWith("pay")) {
        if (item.deleted) throw new Error(`${id} foi cancelada`);
        Object.assign(item, pago, {status: "RECEIVED"});
        return avisar("PAYMENT_RECEIVED", "payment", item);
    }
    if (item.subscription) throw new Error("o Asaas falso só paga checkout do plano anual");
    if (parcelas > item.installment.maxInstallmentCount) throw new Error("parcelas demais");
    const total = item.items.reduce((s, i) => s + i.value * i.quantity, 0);
    // O Asaas cria um cadastro novo para quem paga pela página dele.
    const comum = {...pago, customer: novo("cus", {name: "Página"}).id, checkoutSession: id, billingType: "CREDIT_CARD", status: "CONFIRMED"};
    let primeira;
    if (parcelas === 1) primeira = novo("pay", {...comum, value: total, dueDate: hoje()});
    else {
        const ins = novo("ins", {value: total, installmentCount: parcelas});
        for (let i = 0; i < parcelas; i++) {
            const p = novo("pay", {...comum, installment: ins.id, value: total / parcelas, dueDate: maisMeses(hoje(), i)});
            primeira ??= p;
        }
    }
    item.status = "PAID";
    await avisar("PAYMENT_CONFIRMED", "payment", primeira);
}

/** Estorna a compra inteira, com todas as parcelas. */
async function estornar(id) {
    const alvos = id.startsWith("ins") ? doTipo("pay").filter((p) => p.installment === id) : [itens.get(id)];
    for (const p of alvos) Object.assign(p, {status: "REFUNDED", refunds: [{status: "DONE", value: p.value}]});
    await avisar("PAYMENT_REFUNDED", "payment", alvos[0]);
}

function asaas(metodo, url, corpo, cabecalhos) {
    if (cabecalhos.access_token !== CHAVE) return [401, {}];
    const [rota, id, acao] = url.pathname.slice(1).split("/");
    const prefixo = PREFIXOS[rota];
    if (!prefixo) return [404, {}];
    if (!id && metodo === "GET") {
        const filtros = ["customer", "cpfCnpj", "status", "billingType", "installment"].filter((f) => url.searchParams.get(f));
        const data = doTipo(prefixo).filter((i) => !i.deleted && filtros.every((f) => i[f] === url.searchParams.get(f)));
        const inicio = Number(url.searchParams.get("offset") ?? 0);
        const limite = Number(url.searchParams.get("limit") ?? 10);
        return [200, {data: data.slice(inicio, inicio + limite), hasMore: data.length > inicio + limite}];
    }
    if (!id) {
        const item = novo(prefixo, corpo);
        if (prefixo === "sub") {
            item.status = "ACTIVE";
            novo("pay", {customer: item.customer, subscription: item.id, billingType: item.billingType, value: item.value, dueDate: item.nextDueDate});
        }
        if (prefixo === "chk") Object.assign(item, {status: "ACTIVE", link: `http://api:9000/checkout/${item.id}`});
        return [200, item];
    }
    const item = itens.get(id);
    if (!item) return [404, {}];
    if (acao === "pixQrCode") return [200, {success: true, encodedImage: PNG, payload: `pix-de-teste-${id}`, expirationDate: "2099-01-01 23:59:59"}];
    if (metodo === "PUT") {
        item.value = corpo.value;
        for (const p of abertas(item)) p.value = corpo.value;
    }
    if (metodo === "DELETE") {
        item.deleted = true;
        for (const p of abertas(item)) p.deleted = true;
    }
    if (acao === "cancel") item.status = "CANCELED";
    return [200, item];
}

/** Página do cartão. Os botões dizem o que a operadora respondeu. */
const paginaDoCheckout = (k) => `<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><title>Asaas de mentira</title>
<h1>${k.items[0].name}</h1><label>Parcelas <select>${Array.from({length: k.installment?.maxInstallmentCount ?? 1}, (_, i) => `<option value="${i + 1}">${i + 1}x</option>`).join("")}</select></label>
<button data-ok="1">Cartão aprovado</button><button>Cartão recusado</button><p role="status"></p>
<script>document.querySelectorAll("button").forEach(b => b.onclick = async () => {
  const s = document.querySelector("[role=status]");
  if (!b.dataset.ok) { s.textContent = "Pagamento não autorizado"; return; }
  const r = await fetch("/controle/pagar", {method: "POST", body: JSON.stringify({id: "${k.id}", parcelas: Number(document.querySelector("select").value)})});
  s.textContent = r.ok ? "Pagamento confirmado" : "Falhou";
})</script></html>`;

createServer(async (req, res) => {
    const partes = [];
    for await (const p of req) partes.push(p);
    const texto = Buffer.concat(partes).toString();
    const corpo = texto ? JSON.parse(texto) : {};
    const url = new URL(req.url, "http://falsos");
    const responder = (status, dados) => {
        res.writeHead(status, {"Content-Type": "application/json"});
        res.end(JSON.stringify(dados ?? {}));
    };
    try {
        const [, raiz, id] = url.pathname.split("/");
        if (raiz === "saude") return responder(200);
        if (raiz === "push") return responder(200, {data: [].concat(corpo).map(() => ({status: "ok", id: "x"}))});
        if (raiz === "checkout") {
            res.writeHead(200, {"Content-Type": "text/html; charset=utf-8"});
            return res.end(paginaDoCheckout(itens.get(id)));
        }
        if (raiz !== "controle") return responder(...asaas(req.method, url, corpo, req.headers));
        if (id === "pagar") return responder(200, await pagar(corpo.id, corpo.parcelas));
        if (id === "estornar") return responder(200, await estornar(corpo.id));
        if (id === "item") return responder(200, itens.get(url.searchParams.get("id")));
        if (id === "emails") return responder(200, emails.filter((e) => e.para === url.searchParams.get("para")));
        if (id === "recusar") {
            if (corpo.recusar) recusados.add(corpo.para);
            else recusados.delete(corpo.para);
            return responder(200);
        }
        responder(404);
    } catch (e) {
        console.error(e);
        responder(500, {erro: String(e)});
    }
}).listen(9000);

// ------------------------------------------------------------------- E-mail

const decodificarPalavras = (t) => t.replace(/\r\n[ \t]+/g, " ").replace(/\?=\s+=\?/g, "?==?")
    .replace(/=\?utf-8\?([bq])\?(.*?)\?=/gi, (_, tipo, v) => (/b/i.test(tipo) ? Buffer.from(v, "base64") : solto(v.replace(/_/g, " "))).toString());
const solto = (t) => Buffer.from(t.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), "latin1");

/** Devolve as folhas do MIME, com o conteúdo já decodificado. */
function partesDe(bruto) {
    const corte = bruto.indexOf("\r\n\r\n");
    const cabecalho = bruto.slice(0, corte).replace(/\r\n[ \t]+/g, " ");
    const corpo = bruto.slice(corte + 4);
    const campo = (nome) => new RegExp(`^${nome}: *(.*)$`, "im").exec(cabecalho)?.[1] ?? "";
    const divisa = /boundary="?([^";]+)"?/i.exec(campo("Content-Type"))?.[1];
    if (divisa) return corpo.split(`--${divisa}`).slice(1, -1).flatMap((p) => partesDe(p.replace(/^\r\n/, "")));
    const codificacao = campo("Content-Transfer-Encoding").toLowerCase();
    const conteudo = codificacao === "base64" ? Buffer.from(corpo, "base64") : codificacao === "quoted-printable" ? solto(corpo) : Buffer.from(corpo, "latin1");
    const destino = campo("Content-Disposition");
    const comAcento = /filename\*=utf-8''([^;]+)/i.exec(destino)?.[1];
    const nome = comAcento ? decodeURIComponent(comAcento) : /filename="?([^";]+)"?/i.exec(destino)?.[1];
    return [{nome, conteudo, html: /^text\/html/i.test(campo("Content-Type"))}];
}

function guardar(para, bruto) {
    const partes = partesDe(bruto);
    emails.push({
        para,
        assunto: decodificarPalavras(/^Subject: *((?:.*)(?:\r\n[ \t].*)*)/im.exec(bruto)?.[1] ?? ""),
        texto: partes.filter((p) => !p.nome && !p.html).map((p) => p.conteudo.toString()).join("\n"),
        html: partes.find((p) => p.html)?.conteudo.toString() ?? "",
        anexos: partes.filter((p) => p.nome).map((p) => ({nome: p.nome, tamanho: p.conteudo.length})),
    });
}

createTcp((tomada) => {
    let resto = "";
    let para = "";
    let recebendo = false;
    const dizer = (t) => tomada.write(`${t}\r\n`);
    tomada.on("error", () => {});
    tomada.on("data", (pedaco) => {
        resto += pedaco.toString("latin1");
        while (true) {
            if (recebendo) {
                const fim = resto.indexOf("\r\n.\r\n");
                if (fim < 0) return;
                guardar(para, resto.slice(0, fim).replace(/\r\n\.\./g, "\r\n."));
                resto = resto.slice(fim + 5);
                recebendo = false;
                dizer("250 ok");
                continue;
            }
            const quebra = resto.indexOf("\r\n");
            if (quebra < 0) return;
            const linha = resto.slice(0, quebra);
            resto = resto.slice(quebra + 2);
            if (/^EHLO/i.test(linha)) dizer("250-falso\r\n250-8BITMIME\r\n250 AUTH PLAIN");
            else if (/^AUTH/i.test(linha)) dizer("235 ok");
            else if (/^RCPT TO:/i.test(linha)) {
                para = /<(.*?)>/.exec(linha)[1];
                dizer(recusados.has(para) ? "550 recusado de propósito" : "250 ok");
            } else if (/^DATA/i.test(linha)) {
                recebendo = true;
                dizer("354 pode mandar");
            } else if (/^QUIT/i.test(linha)) {
                dizer("221 tchau");
                tomada.end();
            } else dizer("250 ok");
        }
    });
    dizer("220 falso");
}).listen(2525);
