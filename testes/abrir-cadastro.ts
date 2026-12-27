import {mudarCadastro, sql} from "./apoio";

/** O sistema nasce com o cadastro fechado. A primeira conta da administração só existe por um comando no servidor. */
export default async function abrirCadastro() {
    await sql("UPDATE configuracoes SET cadastro_aberto = TRUE");
    await mudarCadastro(true);
}
