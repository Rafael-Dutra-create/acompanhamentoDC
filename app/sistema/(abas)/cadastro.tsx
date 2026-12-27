import {useCallback, useState} from "react";
import {StyleSheet, Switch, View} from "react-native";
import {Erro, Espera, Etiqueta} from "@/src/componentes/equipe";
import {Faixa, Secao} from "@/src/componentes/largas";
import {TelaSistema, VerMais} from "@/src/componentes/sistema";
import {Botao, Campo, Texto} from "@/src/componentes/ui";
import {mensagemDeErro} from "@/src/servicos/api";
import {buscarCadastro, cancelarConviteDoSistema, ConviteDoSistema, convidarEscritorio, mudarCadastro, reenviarConvite} from "@/src/servicos/sistema";
import {areas, cores, marcaPadrao} from "@/src/tema";
import {dataCompleta, diaLocal} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {useLista} from "@/src/utils/useLista";

const ESTADOS = [["fechado", "Fechado"], ["aberto", "Aberto"]] as const;
const SITUACOES: Record<ConviteDoSistema["situacao"], {nome: string; fundo: string}> = {
    esperando: {nome: "Esperando", fundo: areas.trabalhista.cor},
    aceito: {nome: "Aceito", fundo: areas.familia.cor},
    vencido: {nome: "Vencido", fundo: cores.neutro},
};

function detalhes({cortesia, situacao, expira_em}: ConviteDoSistema): string {
    const acesso = cortesia ? "Cortesia" : "Com teste grátis";
    if (situacao === "aceito") return acesso;
    return `${acesso}. ${situacao === "vencido" ? "Venceu em" : "Vale até"} ${dataCompleta(diaLocal(expira_em))}`;
}

export default function Cadastro() {
    return (
        <TelaSistema titulo="Cadastro" apoio="Quem pode criar um escritório no sistema">
            <Chave/>
            <Convites/>
        </TelaSistema>
    );
}

function Chave() {
    const {dados, erro, recarregar} = useDados(useCallback(() => buscarCadastro(), []));
    const [abrindo, setAbrindo] = useState(false);
    const [falha, setFalha] = useState("");
    const [ocupado, setOcupado] = useState(false);

    const mudar = async (aberto: boolean) => {
        setFalha("");
        setOcupado(true);
        try {
            await mudarCadastro(aberto);
            await recarregar();
            setAbrindo(false);
        } catch (e) {
            setFalha(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    return (
        <Secao titulo="Cadastro de escritórios">
            {(!dados || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
            {dados && (
                <>
                    <Faixa rotulo="Cadastro de escritórios" opcoes={ESTADOS} valor={dados.aberto ? "aberto" : "fechado"} style={{width: "100%", maxWidth: 400}} mudar={(novo) => {
                        if (ocupado) return;
                        if (novo === "aberto") setAbrindo(!dados.aberto);
                        else if (dados.aberto) void mudar(false);
                        else setAbrindo(false);
                    }}/>
                    <Texto>{dados.aberto ? "Qualquer pessoa pode criar um escritório, com teste grátis." : "Só cria um escritório quem recebe um convite seu. Quem já tem conta continua entrando."}</Texto>
                </>
            )}
            {abrindo && (
                <View style={estilos.pergunta}>
                    <Texto tipo="subtitulo">Abrir o cadastro?</Texto>
                    <Texto>Qualquer pessoa poderá criar um escritório.</Texto>
                    <View style={estilos.botoes}>
                        <Botao compacto titulo="Voltar" variante="contorno" style={{flex: 1}} disabled={ocupado} onPress={() => setAbrindo(false)}/>
                        <Botao compacto titulo={ocupado ? "Abrindo…" : "Sim, abrir"} style={{flex: 1}} disabled={ocupado} onPress={() => void mudar(true)}/>
                    </View>
                </View>
            )}
            <Erro>{falha}</Erro>
        </Secao>
    );
}

function Convites() {
    const lista = useLista<ConviteDoSistema>("/plataforma/convites");
    const {itens, erro, recarregar} = lista;
    const [convidando, setConvidando] = useState(false);
    const [email, setEmail] = useState("");
    const [cortesia, setCortesia] = useState(false);
    const [erroEmail, setErroEmail] = useState("");
    const [falha, setFalha] = useState("");
    const [feito, setFeito] = useState("");
    const [semEmail, setSemEmail] = useState<{id: number; email: string} | null>(null);
    const [ocupado, setOcupado] = useState(false);

    const fazer = async (acao: () => Promise<void>) => {
        setFalha("");
        setFeito("");
        setSemEmail(null);
        setOcupado(true);
        try {
            await acao();
        } catch (e) {
            setFalha(mensagemDeErro(e));
        }
        // Mesmo recusado, o convite pode ter mudado: aceito nesse meio-tempo, por exemplo.
        await recarregar();
        setOcupado(false);
    };
    const contar = ({id, email: para, email_enviado}: ConviteDoSistema & {email_enviado: boolean}) => {
        if (email_enviado) setFeito(`Convite enviado para ${para}.`);
        else setSemEmail({id, email: para});
    };
    const convidar = () => {
        const para = email.trim();
        if (!/^\S+@\S+\.\S+$/.test(para)) return setErroEmail("Digite um e-mail válido.");
        void fazer(async () => {
            contar(await convidarEscritorio(para, cortesia));
            setEmail("");
            setCortesia(false);
            setConvidando(false);
        });
    };
    const reenviar = (id: number) => void fazer(async () => contar(await reenviarConvite(id)));

    return (
        <>
            {convidando ? (
                <Secao titulo="Convidar escritório">
                    <Campo rotulo="E-mail" placeholder="responsavel@escritorio.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254}
                           value={email} erro={erroEmail} onSubmitEditing={convidar} onChangeText={(v) => {
                        setEmail(v);
                        setErroEmail("");
                    }}/>
                    <View style={estilos.linha}>
                        <View style={{flex: 1}}>
                            <Texto tipo="forte">Cortesia: usar sem pagar</Texto>
                            <Texto tipo="apoio">Sem prazo e sem cobrança, até você tirar a cortesia.</Texto>
                        </View>
                        <Switch accessibilityLabel="Cortesia: usar sem pagar" value={cortesia} onValueChange={setCortesia} thumbColor={cores.branco}
                                trackColor={{true: marcaPadrao.cor, false: cores.bordaCampo}} {...{activeThumbColor: cores.branco}}/>
                    </View>
                    <View style={estilos.botoes}>
                        <Botao compacto titulo="Voltar" variante="contorno" style={{flex: 1}} disabled={ocupado} onPress={() => setConvidando(false)}/>
                        <Botao compacto titulo={ocupado ? "Enviando…" : "Enviar convite"} style={{flex: 1}} disabled={ocupado} onPress={convidar}/>
                    </View>
                    <Erro>{falha}</Erro>
                </Secao>
            ) : <Botao titulo="Convidar escritório" icone="add" style={{alignSelf: "flex-start"}} onPress={() => {
                setFalha("");
                setFeito("");
                setConvidando(true);
            }}/>}
            {!!feito && <Texto tipo="forte" accessibilityLiveRegion="polite">{feito}</Texto>}
            {!convidando && <Erro>{falha}</Erro>}
            {semEmail && (
                <View accessibilityLiveRegion="polite" style={[estilos.pergunta, {backgroundColor: areas.trabalhista.cor}]}>
                    <Texto>O convite para {semEmail.email} foi criado, mas o e-mail não saiu.</Texto>
                    <Botao compacto titulo="Enviar de novo" cor={cores.tinta} disabled={ocupado} onPress={() => reenviar(semEmail.id)}/>
                </View>
            )}
            <Secao titulo="Convites" style={{gap: 0}}>
                {(!itens || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
                {itens?.length === 0 && <Texto>Nenhum convite ainda.</Texto>}
                {itens?.map((c, i) => (
                    <View key={c.id} style={[estilos.convite, i > 0 && estilos.divisa]}>
                        <View style={{flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0}}>
                            <Texto tipo="forte">{c.email}</Texto>
                            <Texto tipo="apoio">{detalhes(c)}</Texto>
                        </View>
                        <Etiqueta fundo={SITUACOES[c.situacao].fundo}>{SITUACOES[c.situacao].nome}</Etiqueta>
                        {c.situacao !== "aceito" && (
                            <View style={{flexDirection: "row", gap: 8}}>
                                <Botao compacto titulo="Reenviar" rotulo={`Reenviar convite para ${c.email}`} variante="contorno" disabled={ocupado} onPress={() => reenviar(c.id)}/>
                                <Botao compacto titulo="Cancelar" rotulo={`Cancelar convite para ${c.email}`} variante="contorno" cor={cores.erro} disabled={ocupado}
                                       onPress={() => void fazer(() => cancelarConviteDoSistema(c.id))}/>
                            </View>
                        )}
                    </View>
                ))}
            </Secao>
            <VerMais {...lista}/>
        </>
    );
}

const estilos = StyleSheet.create({
    pergunta: {borderRadius: 14, padding: 16, gap: 10, backgroundColor: cores.fundo},
    botoes: {flexDirection: "row", gap: 10},
    linha: {flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56},
    convite: {flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, paddingVertical: 14},
    divisa: {borderTopWidth: 1, borderTopColor: cores.linha},
});
