import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback, useState} from "react";
import {ScrollView, StyleSheet, TextInputProps, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {Espera, Linha, Opcoes} from "@/src/componentes/equipe";
import {EscritorioLargo} from "@/src/componentes/EscritorioLargo";
import {EmailESenha} from "@/src/componentes/EmailESenha";
import {SecaoPrivacidade} from "@/src/componentes/legal";
import {MeusDados} from "@/src/componentes/MeusDados";
import {Botao, Campo, Cartao, Coluna, Iniciais, Texto} from "@/src/componentes/ui";
import {useEquipe} from "@/src/contexto/Equipe";
import {useSessao} from "@/src/contexto/Sessao";
import {mensagemDeErro} from "@/src/servicos/api";
import {buscarAssinatura} from "@/src/servicos/escritorio";
import {buscarEscritorio, listarMembros, mudarEscritorio, PAPEIS} from "@/src/servicos/equipe";
import {areas, cores, marcas} from "@/src/tema";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

/** Um dado do escritório, que o administrador troca ali mesmo. */
function Dado({escritorioId, chave, rotulo, atual, cor, podeMudar, salvar: rotuloSalvar, problema, aoSalvar, ...campo}: {
    escritorioId: number; chave: "nome" | "telefone" | "email_documentos" | "horario_atendimento"; rotulo: string; atual: string; cor: string; podeMudar: boolean; salvar: string;
    problema?: (valor: string) => string;
    aoSalvar?: () => Promise<void>;
} & Pick<TextInputProps, "keyboardType" | "autoCapitalize" | "placeholder" | "maxLength">) {
    const [valor, setValor] = useState(atual);
    const [salvo, setSalvo] = useState(atual);
    const [erro, setErro] = useState("");
    const [ocupado, setOcupado] = useState(false);

    const salvar = async () => {
        const novo = valor.trim();
        const errado = problema?.(novo);
        if (errado) return setErro(errado);
        setOcupado(true);
        try {
            await mudarEscritorio(escritorioId, {[chave]: novo});
            setValor(novo);
            setSalvo(novo);
            // Já está salvo: uma falha aqui só atrasa a troca no resto da tela.
            await aoSalvar?.().catch(() => undefined);
        } catch (e) {
            setErro(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    if (!podeMudar) return salvo ? <View><Texto tipo="subtitulo">{rotulo}</Texto><Texto selectable>{salvo}</Texto></View> : null;
    return (
        <>
            <Campo
                {...campo}
                rotulo={rotulo}
                value={valor}
                erro={erro}
                onChangeText={(texto) => {
                    setValor(texto);
                    setErro("");
                }}
            />
            {valor.trim() !== salvo && <Botao compacto titulo={ocupado ? "Salvando…" : rotuloSalvar} cor={cor} disabled={ocupado} onPress={() => void salvar()}/>}
        </>
    );
}

function Estreito() {
    const {equipe, escritorios: comoCliente, sair, atualizar} = useSessao();
    const {escritorio, trocar} = useEquipe();
    const {top} = useSafeAreaInsets();
    const {cor, suave} = marcas[escritorio.marca];
    const admin = escritorio.papel === "admin";
    const buscar = useCallback(async () => {
        const [dados, membros, cortesia] = await Promise.all([
            buscarEscritorio(escritorio.id), listarMembros(escritorio.id),
            // Só muda uma frase: uma falha aqui não derruba a tela.
            buscarAssinatura(escritorio.id).then((a) => a.cortesia, () => false),
        ]);
        return {id: escritorio.id, dados, membros, cortesia};
    }, [escritorio.id]);
    const {dados, erro, recarregar} = useDados(buscar);
    // Ao trocar de escritório, não mostra os dados do anterior enquanto os novos não chegam.
    const atual = dados?.id === escritorio.id ? dados : null;

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo, paddingTop: top}}>
            <StatusBar style="dark"/>
            <ScrollView keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>
                    <Texto tipo="titulo" style={{fontSize: 26, lineHeight: 31}}>{escritorio.nome}</Texto>
                    {equipe.length > 1 && <Opcoes rotulo="Escritório em uso" opcoes={equipe} valor={escritorio.id} mudar={trocar}/>}
                    {!atual || erro ? <Espera erro={erro} recarregar={recarregar}/> : null}
                    {atual && (
                        <View key={atual.id} style={[estilos.dados, {backgroundColor: areas.trabalhista.cor}]}>
                            {admin && (
                                <Dado
                                    escritorioId={atual.id} chave="nome" rotulo="Nome do escritório" salvar="Salvar nome" aoSalvar={atualizar}
                                    atual={atual.dados.nome} cor={cor} podeMudar maxLength={255}
                                    problema={(nome) => (nome.length < 3 ? "Digite o nome do escritório." : "")}
                                />
                            )}
                            <Dado
                                escritorioId={atual.id} chave="telefone" rotulo="Telefone" salvar="Salvar telefone"
                                atual={atual.dados.telefone ?? ""} cor={cor} podeMudar={admin} keyboardType="phone-pad" maxLength={20}
                                problema={(telefone) => (telefone.replace(/\D/g, "").length < 10 ? "Digite o telefone com DDD." : "")}
                            />
                            <Dado
                                escritorioId={atual.id} chave="email_documentos" rotulo="E-mail que recebe os documentos" salvar="Salvar e-mail"
                                atual={atual.dados.email_documentos} cor={cor} podeMudar={admin} keyboardType="email-address" autoCapitalize="none"
                                problema={(email) => (/^\S+@\S+\.\S+$/.test(email) ? "" : "Digite um e-mail válido.")}
                            />
                            <Dado
                                escritorioId={atual.id} chave="horario_atendimento" rotulo="Horário de atendimento (opcional)" salvar="Salvar horário"
                                atual={atual.dados.horario_atendimento ?? ""} cor={cor} podeMudar={admin} placeholder="Segunda a sexta, das 9h às 18h" maxLength={200}
                            />
                        </View>
                    )}
                    <Cartao style={estilos.lista}>
                        {admin && (
                            <Linha titulo="Marca do escritório" apoio={`Cor ${marcas[escritorio.marca].nome}`} inicio={<View style={[estilos.cor, {backgroundColor: cor}]}/>} onPress={() => router.push("/advogado/marca")}/>
                        )}
                        <Linha titulo="Assinatura" apoio={!atual ? "" : atual.cortesia ? "Cortesia, sem cobrança" : "Plano e pagamento"} onPress={() => router.push({pathname: "/assinatura", params: {escritorio: escritorio.id}})}/>
                    </Cartao>
                    {atual && (
                        <Cartao style={{gap: 4}}>
                            <Texto tipo="subtitulo">Equipe</Texto>
                            {atual.membros.map((m) => (
                                <Linha
                                    key={m.id}
                                    titulo={m.nome}
                                    apoio={PAPEIS[m.papel].nome + (m.oab ? `, OAB ${m.oab}` : "")}
                                    inicio={<Iniciais nome={m.nome} fundo={suave}/>}
                                />
                            ))}
                            {admin && <Botao compacto titulo="Gerenciar equipe" variante="contorno" cor={cor} onPress={() => router.push("/advogado/equipe")}/>}
                        </Cartao>
                    )}
                    <MeusDados cor={cor} suave={suave}/>
                    <EmailESenha cor={cor}/>
                    <SecaoPrivacidade/>
                    {comoCliente.length > 0 && <Botao titulo="Ver meus processos como cliente" variante="contorno" cor={cor} onPress={() => router.replace("/cliente/processos")}/>}
                    <Botao titulo="Sair" variante="contorno" cor={cor} onPress={() => void sair()}/>
                </Coluna>
            </ScrollView>
        </View>
    );
}

export default function Escritorio() {
    const {escritorio} = useEquipe();
    return useLargo() ? <EscritorioLargo key={escritorio.id}/> : <Estreito/>;
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24, gap: 16},
    dados: {borderRadius: 16, padding: 16, gap: 10},
    lista: {paddingVertical: 4},
    cor: {width: 40, height: 40, borderRadius: 12},
});
