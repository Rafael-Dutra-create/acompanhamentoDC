// Roda tudo e só diz que passou se cada parte rodou de verdade.
//   npm run teste                    tudo
//   npm run teste -- telas           só as telas
//   npm run teste -- telas conversa  só um arquivo de telas
//   npm run teste -- api             só a API
import {spawn} from "node:child_process";
import {createWriteStream, existsSync, mkdirSync, readFileSync, rmSync} from "node:fs";
import {dirname, resolve} from "node:path";
import {fileURLToPath} from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const resultado = resolve(raiz, "testes/resultado");
const [parte, ...filtros] = process.argv.slice(2);
if (parte && !["telas", "api", "codigo"].includes(parte)) {
    console.error(`Não conheço "${parte}". Use telas, api ou codigo.`);
    process.exit(2);
}
const quer = (nome) => !parte || parte === nome;

const naApi = resolve(process.env.API_DIR || resolve(raiz, "../../acompanhamentoDC-api"));
if (!parte || parte !== "codigo") {
    if (!existsSync(resolve(naApi, "go.mod"))) {
        console.error(`Não achei o projeto da API em ${naApi}. Informe a pasta em API_DIR.`);
        process.exit(2);
    }
}

/** Guarda a saída em arquivo e devolve o texto. */
function rodar(nome, comando, argumentos, mostrar = false) {
    return new Promise((ok) => {
        const arquivo = createWriteStream(resolve(resultado, `${nome}.txt`));
        // Texto de uma execução não pode valer para outra: cada parte começa vazia.
        let texto = "";
        const filho = spawn(comando, argumentos, {cwd: raiz, env: ambiente});
        const receber = (pedaco) => {
            texto += pedaco;
            arquivo.write(pedaco);
            if (mostrar) process.stdout.write(pedaco);
        };
        filho.stdout.on("data", receber);
        filho.stderr.on("data", receber);
        filho.on("error", (e) => receber(String(e)));
        filho.on("close", (codigo) => {
            arquivo.end();
            ok({codigo: codigo ?? 1, texto});
        });
    });
}

// No Windows, o Docker mora no WSL. WSLENV leva a pasta da API já convertida.
const noWindows = process.platform === "win32";
const ambiente = {...process.env, ...(process.env.API_DIR && {API_DIR: naApi, WSLENV: `${process.env.WSLENV ?? ""}:API_DIR/p`})};
const compose = (...resto) => {
    const args = ["compose", "--progress", "quiet", "-f", "testes/compose.yml", ...resto];
    return noWindows ? ["wsl.exe", ["-e", "docker", ...args]] : ["docker", args];
};
const node = (pacote, ...args) => [process.execPath, [resolve(raiz, "node_modules", pacote), ...args]];

async function codigo() {
    const [tipos, regras] = await Promise.all([
        rodar("tipos", ...node("typescript/bin/tsc", "--noEmit")),
        rodar("regras", ...node("eslint/bin/eslint.js", "app", "src", "testes", "--max-warnings", "0")),
    ]);
    return [
        ["Tipos (TypeScript)", tipos.codigo === 0, ""],
        ["Regras (ESLint)", regras.codigo === 0, ""],
    ];
}

async function api() {
    const {codigo: saida, texto} = await rodar("api", ...compose("run", "--rm", "testes-api"));
    const conta = (marca) => (texto.match(new RegExp(`^--- ${marca}: `, "gm")) ?? []).length;
    const [passaram, falharam, pulados] = [conta("PASS"), conta("FAIL"), conta("SKIP") + (texto.includes("PULADO") ? 1 : 0)];
    return ["Testes da API", saida === 0 && passaram > 0 && pulados === 0, `${passaram} passaram, ${falharam} falharam, ${pulados} pulados`];
}

async function telas() {
    const relatorio = resolve(resultado, "telas.json");
    // Com filtro, não roda o resto antes. Se houver mais de um arquivo, vai um teste por vez: um deles pode fechar o cadastro.
    const semEspera = filtros.length ? ["--no-deps", ...(filtros.length > 1 ? ["--workers=1"] : [])] : [];
    const {codigo: saida} = await rodar("telas", ...compose("run", "--rm", "telas", ...filtros, ...semEspera), true);
    if (!existsSync(relatorio)) return ["Testes das telas", false, "não chegaram a rodar"];
    const {expected, unexpected, skipped, flaky} = JSON.parse(readFileSync(relatorio, "utf8")).stats;
    return ["Testes das telas", saida === 0 && expected > 0 && skipped === 0, `${expected} passaram, ${unexpected + flaky} falharam, ${skipped} pulados`];
}

rmSync(resultado, {recursive: true, force: true});
mkdirSync(resultado, {recursive: true});
const inicio = Date.now();
const partes = [];
const comDocker = quer("telas") || quer("api");
const desmontar = () => rodar("desmontar", ...compose("--profile", "*", "down", "--remove-orphans"));
process.on("SIGINT", () => void desmontar().then(() => process.exit(130)));

try {
    const doCodigo = quer("codigo") ? codigo() : [];
    if (comDocker) {
        console.log("Montando o ambiente de teste. A primeira vez demora alguns minutos.");
        await desmontar();
        const montagem = quer("telas") ? await rodar("montar", ...compose("build", "migrar", "telas")) : {codigo: 0};
        // Sobe uma vez só, para as duas partes não disputarem.
        const subida = montagem.codigo ? montagem : await rodar("subir", ...compose("up", "-d", "--wait", ...(quer("telas") ? ["api"] : ["db"])));
        if (subida.codigo) {
            console.error(subida.texto.slice(-3000));
            partes.push(["Ambiente de teste", false, "não subiu"]);
        } else partes.push(...await Promise.all([quer("api") && api(), quer("telas") && telas()].filter(Boolean)));
        const registro = await rodar("servidores", ...compose("logs", "--no-color", "api", "falsos"));
        if (/panic|runtime error/i.test(registro.texto)) partes.push(["Servidor da API", false, "quebrou durante os testes; veja servidores.txt"]);
    }
    partes.unshift(...await doCodigo);
} finally {
    if (comDocker) await desmontar();
}

console.log("");
for (const [nome, passou, detalhe] of partes) console.log(`${passou ? "PASSOU" : "FALHOU"}  ${nome}${detalhe && `: ${detalhe}`}`);
const tudo = partes.length > 0 && partes.every(([, passou]) => passou);
console.log(`\n${tudo ? "Tudo certo" : "Algo falhou"} em ${Math.round((Date.now() - inicio) / 1000)} s. Detalhes em testes/resultado.`);
process.exit(tudo ? 0 : 1);
