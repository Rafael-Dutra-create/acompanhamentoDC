import {Ionicons} from "@expo/vector-icons";
import {Redirect, router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback, useState} from "react";
import {KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View} from "react-native";
import {Erro, Espera, irParaInicio, Linha, Opcoes} from "@/src/componentes/equipe";
import {CartaoOpcao, Colunas, Pagina, Secao} from "@/src/componentes/largas";
import {Botao, Cabecalho, Campo, Cartao, Coluna, Iniciais, Texto, voltar} from "@/src/componentes/ui";
import {useEquipe} from "@/src/contexto/Equipe";
import {useSessao} from "@/src/contexto/Sessao";
import type {Papel} from "@/src/dados/tipos";
import {mensagemDeErro} from "@/src/servicos/api";
import {cancelarConvite, convidar, listarConvites, listarMembros, Membro, mudarPapel, PAPEIS, removerMembro} from "@/src/servicos/equipe";
import {cores, marcas} from "@/src/tema";
import {diaEMes, diaLocal} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

const OPCOES = (Object.keys(PAPEIS) as Papel[]).map((id) => ({id, nome: PAPEIS[id].nome}));

export default function Equipe() {
    const {usuario, atualizar} = useSessao();
    const {escritorio} = useEquipe();
    const {cor, suave} = marcas[escritorio.marca];
    const buscar = useCallback(async () => {
        const [membros, convites] = await Promise.all([listarMembros(escritorio.id), listarConvites(escritorio.id)]);
        return {membros, convites: convites.filter((c) => c.papel)};
    }, [escritorio.id]);
    const {dados, erro, recarregar} = useDados(buscar);
    const [aberto, setAberto] = useState<number>();
    const [confirmando, setConfirmando] = useState(false);
    const [email, setEmail] = useState("");
    const [papel, setPapel] = useState<Papel>("advogado");
    const [ocupado, setOcupado] = useState(false);
    const [falha, setFalha] = useState("");
    const largo = useLargo();

    if (escritorio.papel !== "admin") return <Redirect href="/advogado"/>;

    const fazer = async (acao: () => Promise<unknown>) => {
        setFalha("");
        setOcupado(true);
        try {
            await acao();
            await recarregar();
        } catch (e) {
            setFalha(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    const abrir = (id: number) => {
        setConfirmando(false);
        setAberto(aberto === id ? undefined : id);
    };

    const trocarPapel = (m: Membro, novo: Papel) => fazer(async () => {
        await mudarPapel(escritorio.id, m.id, novo);
        // Quem muda o próprio papel perde ou ganha acesso na hora.
        if (m.user_id === usuario?.id) await atualizar();
    });

    const enviar = () => {
        const destino = email.trim();
        if (!/^\S+@\S+\.\S+$/.test(destino)) return setFalha("Digite um e-mail válido.");
        void fazer(async () => {
            const {email_enviado} = await convidar(escritorio.id, {email: destino, papel});
            setEmail("");
            if (!email_enviado) setFalha("O convite foi criado, mas o e-mail não saiu. Convide de novo.");
        });
    };

    const membros = dados?.membros.map((m) => (
        <View key={m.id}>
            <Linha
                titulo={m.user_id === usuario?.id ? `${m.nome} (você)` : m.nome}
                apoio={largo ? m.email : PAPEIS[m.papel].nome}
            fim={largo && (
                <>
                    <Texto style={{width: 130}}>{PAPEIS[m.papel].nome}</Texto>
                    <Ionicons name={aberto === m.id ? "chevron-up" : "chevron-down"} size={20} color={cores.tinta}/>
                </>
            )}
                inicio={<Iniciais nome={m.nome} fundo={suave}/>}
                onPress={() => abrir(m.id)}
            />
            {aberto === m.id && (
                <View style={{gap: 10, paddingBottom: 14}}>
                    <Opcoes rotulo="Papel" opcoes={OPCOES} valor={m.papel} mudar={(novo) => novo !== m.papel && !ocupado && void trocarPapel(m, novo)}/>
                    <Texto tipo="apoio">{PAPEIS[m.papel].pode}.</Texto>
                    {m.user_id !== usuario?.id && (confirmando ? (
                        <>
                            <Texto tipo="forte">Tirar {m.nome} da equipe? A pessoa perde o acesso na hora.</Texto>
                            <View style={{flexDirection: "row", gap: 10}}>
                                <Botao compacto titulo="Manter" variante="contorno" cor={cor} style={{flex: 1}} onPress={() => setConfirmando(false)}/>
                                <Botao compacto titulo="Tirar" cor={cores.erro} disabled={ocupado} style={{flex: 1}} onPress={() => void fazer(() => removerMembro(escritorio.id, m.id))}/>
                            </View>
                        </>
                    ) : <Botao compacto titulo="Tirar da equipe" variante="contorno" cor={cores.erro} onPress={() => setConfirmando(true)}/>)}
                </View>
            )}
        </View>
    ));
    const convites = dados?.convites.map((c) => (
        <View key={c.id} style={estilos.convite}>
            <View style={{flex: 1}}>
                <Texto tipo="forte">{c.email}</Texto>
                <Texto tipo="apoio">{c.papel && PAPEIS[c.papel].nome}, vale até {diaEMes(diaLocal(c.expira_em))}</Texto>
            </View>
            <Botao compacto titulo="Cancelar" variante="contorno" cor={cor} disabled={ocupado} onPress={() => void fazer(() => cancelarConvite(escritorio.id, c.id))}/>
        </View>
    ));

    if (largo) {
        return (
            <Pagina titulo="Equipe" apoio="Quem trabalha no escritório e o que cada um pode fazer" voltarPara={{nome: "Escritório", onPress: () => voltar(() => router.replace("/advogado/escritorio"))}}>
                {(!dados || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
                <Colunas
                    lado={(
                        <Secao titulo="Convidar para a equipe">
                            <Campo rotulo="E-mail" placeholder="colega@email.com" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail}/>
                            <View accessibilityRole="radiogroup" accessibilityLabel="Papel" style={{gap: 10}}>
                                {OPCOES.map(({id, nome}) => <CartaoOpcao key={id} titulo={nome} apoio={`${PAPEIS[id].pode}.`} marcada={papel === id} cor={cor} onPress={() => setPapel(id)}/>)}
                            </View>
                            <Erro>{falha}</Erro>
                            <Botao titulo="Enviar convite" cor={cor} disabled={ocupado || !email.trim() || !escritorio.podeCadastrar} onPress={enviar}/>
                        </Secao>
                    )}
                >
                    {dados && <Secao titulo="Pessoas" style={{gap: 0}}>{membros}</Secao>}
                    {!!dados?.convites.length && <Secao titulo="Convites enviados">{convites}</Secao>}
                </Colunas>
            </Pagina>
        );
    }

    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Equipe" apoio={escritorio.nome} aoVoltarSemHistorico={irParaInicio}/>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>
                    {(!dados || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
                    <Erro>{falha}</Erro>
                    {dados && (
                        <Cartao style={{paddingVertical: 4}}>
                            {membros}
                        </Cartao>
                    )}
                    {dados && dados.convites.length > 0 && (
                        <Cartao style={{gap: 10}}>
                            <Texto tipo="subtitulo">Convites enviados</Texto>
                            {convites}
                        </Cartao>
                    )}
                    <Cartao style={{gap: 14}}>
                        <Texto tipo="subtitulo">Convidar para a equipe</Texto>
                        <Campo rotulo="E-mail" placeholder="colega@email.com" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail}/>
                        <Opcoes rotulo="Papel" opcoes={OPCOES} valor={papel} mudar={setPapel}/>
                        <Texto tipo="apoio">{PAPEIS[papel].pode}.</Texto>
                        <Botao titulo="Enviar convite" cor={cor} disabled={ocupado || !escritorio.podeCadastrar} onPress={enviar}/>
                    </Cartao>
                </Coluna>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 28, gap: 16},
    convite: {flexDirection: "row", alignItems: "center", gap: 12},
});
