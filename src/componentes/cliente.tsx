import {router} from "expo-router";
import {useCallback, useState} from "react";
import {ScrollView, StyleSheet, Switch, View} from "react-native";
import {podePublicar, useEquipe} from "@/src/contexto/Equipe";
import {ErroApi, mensagemDeErro} from "@/src/servicos/api";
import {buscarCliente, ClienteDoEscritorio, convidar, criarCliente, DadosCliente, listarConvites, listarProcessos, mudarCliente} from "@/src/servicos/equipe";
import {cores, marcas} from "@/src/tema";
import {diaEMes, diaLocal} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {Erro, irParaInicio} from "./equipe";
import {Botao, Campo, Cartao, Coluna, Rodape, Texto, voltar} from "./ui";

// Peças do cadastro de um cliente, usadas no celular e ao lado da lista no computador.

/** Cadastro, processos e convite em aberto. */
export function useCliente(id: number) {
    const {escritorio} = useEquipe();
    return useDados(useCallback(async () => {
        const [cliente, processos, convites] = await Promise.all([
            buscarCliente(escritorio.id, id), listarProcessos(escritorio.id, id), listarConvites(escritorio.id),
        ]);
        return {cliente, processos, convite: convites.find((c) => c.cliente_id === id)};
    }, [escritorio.id, id]));
}

/** Para quem ainda não entrou. */
export function ConviteCliente({cliente, expiraEm, recarregar}: {cliente: ClienteDoEscritorio; expiraEm?: string; recarregar: () => Promise<void>}) {
    const {escritorio} = useEquipe();
    const [ocupado, setOcupado] = useState(false);
    const [falha, setFalha] = useState("");
    if (!cliente.ativo || cliente.tem_acesso) return null;

    const enviar = async () => {
        setOcupado(true);
        setFalha("");
        try {
            const {email_enviado} = await convidar(escritorio.id, {cliente_id: cliente.id});
            if (!email_enviado) setFalha("O convite foi criado, mas o e-mail não saiu. Tente enviar de novo.");
            await recarregar();
        } catch (e) {
            setFalha(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    return (
        <Cartao style={{gap: 10}}>
            <Texto tipo="subtitulo">{expiraEm ? "Convite enviado" : "Ainda não entrou"}</Texto>
            <Texto>
                {expiraEm
                    ? `Vale até ${diaEMes(diaLocal(expiraEm))}, para ${cliente.email}.`
                    : `O convite vai para ${cliente.email}. Com ele, o cliente cria a conta e vê os processos.`}
            </Texto>
            <Erro>{falha}</Erro>
            <Botao
                compacto
                titulo={ocupado ? "Enviando…" : expiraEm ? "Enviar de novo" : "Enviar convite"}
                variante={expiraEm ? "contorno" : "cheio"}
                cor={marcas[escritorio.marca].cor}
                disabled={ocupado || !escritorio.podeCadastrar}
                onPress={() => void enviar()}
            />
        </Cartao>
    );
}

/** Desativar tira o acesso do cliente sem apagar nada. Só admin e advogado decidem isso. */
export function AcessoCliente({cliente, recarregar}: {cliente: ClienteDoEscritorio; recarregar: () => Promise<void>}) {
    const {escritorio} = useEquipe();
    const {cor} = marcas[escritorio.marca];
    const [confirmando, setConfirmando] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const [falha, setFalha] = useState("");
    const podeMudar = podePublicar(escritorio);

    const mudar = async (ativo: boolean) => {
        setOcupado(true);
        setFalha("");
        try {
            await mudarCliente(escritorio.id, cliente.id, {ativo});
            setConfirmando(false);
            await recarregar();
        } catch (e) {
            setFalha(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    if (!cliente.ativo) {
        return (
            <Cartao style={{gap: 10}}>
                <Texto tipo="subtitulo">Cliente inativo</Texto>
                <Texto>Não vê os processos nem conversa com o escritório.</Texto>
                <Erro>{falha}</Erro>
                {podeMudar && <Botao compacto titulo={ocupado ? "Reativando…" : "Reativar cliente"} cor={cor} disabled={ocupado} onPress={() => void mudar(true)}/>}
            </Cartao>
        );
    }
    if (!podeMudar) return null;
    if (!confirmando) return <Botao compacto titulo="Desativar cliente" variante="contorno" cor={cores.erro} onPress={() => setConfirmando(true)}/>;
    return (
        <Cartao style={{gap: 10}}>
            <Texto tipo="subtitulo">Desativar {cliente.nome}?</Texto>
            <Texto>
                {cliente.tem_acesso ? "Deixa de ver os processos e as conversas na hora." : "O convite que estiver aberto deixa de valer."} Nada é apagado, e você pode reativar depois.
            </Texto>
            <Erro>{falha}</Erro>
            <View style={{flexDirection: "row", gap: 10}}>
                <Botao compacto titulo="Voltar" variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={() => setConfirmando(false)}/>
                <Botao compacto titulo={ocupado ? "Desativando…" : "Sim, desativar"} cor={cores.erro} style={{flex: 1}} disabled={ocupado} onPress={() => void mudar(false)}/>
            </View>
        </Cartao>
    );
}

/** `solto`: sem a moldura do celular, para ficar dentro de outra tela. */
export function FormularioCliente({cliente, solto}: {cliente?: ClienteDoEscritorio; solto?: boolean}) {
    const {escritorio} = useEquipe();
    const {cor} = marcas[escritorio.marca];
    const [dados, setDados] = useState<DadosCliente>({
        nome: cliente?.nome ?? "", email: cliente?.email ?? "", telefone: cliente?.telefone ?? "", documento: cliente?.documento ?? "",
    });
    const [erros, setErros] = useState<Partial<DadosCliente>>({});
    const [comConvite, setComConvite] = useState(true);
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);

    const campo = (chave: keyof DadosCliente) => ({
        value: dados[chave],
        erro: erros[chave],
        onChangeText: (valor: string) => {
            setDados((d) => ({...d, [chave]: valor}));
            setErros((e) => ({...e, [chave]: undefined}));
        },
    });

    const salvar = async () => {
        const limpos: DadosCliente = {nome: dados.nome.trim(), email: dados.email.trim(), telefone: dados.telefone.trim(), documento: dados.documento.trim()};
        const novos: Partial<DadosCliente> = {};
        if (limpos.nome.length < 3) novos.nome = "Digite o nome completo.";
        if (!/^\S+@\S+\.\S+$/.test(limpos.email)) novos.email = "Digite um e-mail válido.";
        setErros(novos);
        if (Object.keys(novos).length > 0) return;
        setAviso("");
        setOcupado(true);
        try {
            if (cliente) {
                await mudarCliente(escritorio.id, cliente.id, limpos);
                voltar(irParaInicio);
                return;
            }
            const {id} = await criarCliente(escritorio.id, limpos);
            // O cadastro já está salvo: se o convite falhar, a tela do cliente oferece enviar de novo.
            if (comConvite) await convidar(escritorio.id, {cliente_id: id}).catch(() => undefined);
            router.replace({pathname: "/advogado/cliente/[id]", params: {id}});
        } catch (e) {
            if (e instanceof ErroApi && e.codigo.startsWith("documento_")) setErros({documento: e.message});
            else setAviso(mensagemDeErro(e));
            setOcupado(false);
        }
    };

    const campos = (
        <>
            <Campo rotulo="Nome completo" {...campo("nome")}/>
            <Campo rotulo="E-mail" placeholder="cliente@email.com" keyboardType="email-address" autoCapitalize="none" {...campo("email")}/>
            <Campo rotulo="Celular (opcional)" placeholder="(21) 95555-0100" keyboardType="phone-pad" {...campo("telefone")}/>
            <Campo rotulo="CPF ou CNPJ (opcional)" autoCapitalize="characters" {...campo("documento")}/>
            {!cliente && (
                <View style={estilos.linha}>
                    <View style={{flex: 1}}>
                        <Texto tipo="forte">Enviar o convite agora</Texto>
                        <Texto tipo="apoio">O cliente recebe um e-mail para criar a conta.</Texto>
                    </View>
                    <Switch
                        accessibilityLabel="Enviar o convite agora"
                        value={comConvite}
                        onValueChange={setComConvite}
                        trackColor={{true: cor, false: cores.bordaCampo}}
                        thumbColor={cores.branco}
                        {...{activeThumbColor: cores.branco}}
                    />
                </View>
            )}
            {cliente && !cliente.tem_acesso && <Texto tipo="apoio">Se mudar o e-mail, o convite anterior deixa de valer.</Texto>}
        </>
    );
    const acoes = (
        <>
            <Erro>{aviso}</Erro>
            <Botao titulo={ocupado ? "Salvando…" : cliente ? "Salvar" : "Cadastrar cliente"} cor={cor} disabled={ocupado} onPress={() => void salvar()}/>
        </>
    );
    if (solto) return <>{campos}{acoes}</>;
    return (
        <>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>{campos}</Coluna>
            </ScrollView>
            <Rodape>{acoes}</Rodape>
        </>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 14},
    linha: {flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58},
});
