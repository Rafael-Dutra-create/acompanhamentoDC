import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {ScrollView, StyleSheet, View} from "react-native";
import {Colunas, Pagina, Secao} from "@/src/componentes/largas";
import {LogoEscritorio} from "@/src/componentes/LogoEscritorio";
import {irParaProcessos} from "@/src/componentes/NaoEncontrado";
import {PreferenciasAvisos} from "@/src/componentes/PreferenciasAvisos";
import {Botao, Cabecalho, Cartao, Coluna, Iniciais, Rodape, Texto} from "@/src/componentes/ui";
import {useSessao} from "@/src/contexto/Sessao";
import type {Escritorio} from "@/src/dados/tipos";
import {cores, marcaPadrao, marcas} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";

function Contato({escritorio: {telefone, horario}}: {escritorio: Escritorio}) {
    return (
        <>
            {!!telefone && <View><Texto tipo="apoio">Telefone</Texto><Texto selectable tipo="forte">{telefone}</Texto></View>}
            {!!horario && <View><Texto tipo="apoio">Horário de atendimento</Texto><Texto tipo="forte">{horario}</Texto></View>}
        </>
    );
}

export default function Perfil() {
    const {usuario, escritorios, sair} = useSessao();
    const largo = useLargo();
    if (!usuario) return null;
    const marca = escritorios.length === 1 ? marcas[escritorios[0].marca] : marcaPadrao;

    const pessoa = (
        <View style={estilos.linha}>
            <Iniciais nome={usuario.nome} fundo={marca.suave}/>
            <View style={{flex: 1}}>
                <Texto tipo="subtitulo" style={{fontSize: 24, lineHeight: 29}}>{usuario.nome}</Texto>
                <Texto tipo="apoio">{usuario.email}</Texto>
                {!!usuario.celular && <Texto tipo="apoio">{usuario.celular}</Texto>}
            </View>
        </View>
    );

    if (largo) {
        return (
            <Pagina titulo="Meu perfil" apoio="Sua conta e quem cuida dos seus processos">
                <Colunas
                    lado={escritorios.length > 0 && (
                        <Secao titulo={escritorios.length === 1 ? "Meu escritório" : "Meus escritórios"}>
                            {escritorios.map((e) => (
                                <View key={e.id} style={{gap: 12}}>
                                    <View style={[estilos.escritorio, {backgroundColor: marcas[e.marca].cor}]}><LogoEscritorio escritorio={e}/></View>
                                    <Contato escritorio={e}/>
                                </View>
                            ))}
                            <Botao compacto titulo="Conversar" icone="chatbox-outline" variante="contorno" cor={marca.cor} onPress={() => router.push("/cliente/conversa")}/>
                        </Secao>
                    )}
                >
                    <Secao>{pessoa}</Secao>
                    <PreferenciasAvisos cor={marca.cor}/>
                </Colunas>
            </Pagina>
        );
    }

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Meu perfil" aoVoltarSemHistorico={irParaProcessos}/>
            <ScrollView style={{flex: 1}}>
                <Coluna style={estilos.conteudo}>
                    {pessoa}
                    <PreferenciasAvisos cor={marca.cor}/>
                    {escritorios.map((e) => (
                        <Cartao key={e.id} style={{gap: 12}}>
                            <Texto tipo="subtitulo">{e.nome}</Texto>
                            <Contato escritorio={e}/>
                        </Cartao>
                    ))}
                </Coluna>
            </ScrollView>
            <Rodape><Botao titulo="Sair" variante="contorno" cor={marca.cor} onPress={() => void sair()}/></Rodape>
        </View>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 20, gap: 18},
    escritorio: {borderRadius: 14, paddingHorizontal: 18, paddingVertical: 16},
    linha: {flexDirection: "row", alignItems: "center", gap: 14},
});
