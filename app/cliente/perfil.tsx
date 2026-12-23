import {StatusBar} from "expo-status-bar";
import {ScrollView, StyleSheet, Switch, View} from "react-native";
import {irParaProcessos} from "@/src/componentes/NaoEncontrado";
import {Botao, Cabecalho, Cartao, Coluna, Iniciais, Rodape, Texto} from "@/src/componentes/ui";
import {Avisos, useSessao} from "@/src/contexto/Sessao";
import {cores, marcaPadrao, marcas} from "@/src/tema";

const AVISOS: {id: keyof Avisos; nome: string; apoio: string}[] = [
    {id: "andamentos", nome: "Andamentos", apoio: "Quando o processo muda"},
    {id: "mensagens", nome: "Mensagens", apoio: "Quando o escritório responde"},
    {id: "audiencias", nome: "Audiências", apoio: "Um dia antes e no dia"},
];

export default function Perfil() {
    const {cliente, escritorios, avisos, trocarAviso, sair} = useSessao();
    if (!cliente) return null;
    const marca = escritorios.length === 1 ? marcas[escritorios[0].marca] : marcaPadrao;

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Meu perfil" aoVoltarSemHistorico={irParaProcessos}/>
            <ScrollView style={{flex: 1}}>
                <Coluna style={estilos.conteudo}>
                    <View style={estilos.linha}>
                        <Iniciais nome={cliente.nome} fundo={marca.suave}/>
                        <View style={{flex: 1}}>
                            <Texto tipo="subtitulo" style={{fontSize: 24, lineHeight: 29}}>{cliente.nome}</Texto>
                            <Texto tipo="apoio">{cliente.celular}</Texto>
                        </View>
                    </View>
                    {/* TODO: Salvar as preferências na API, que é quem dispara as notificações. */}
                    <Cartao>
                        <Texto tipo="subtitulo">Quero ser avisado de</Texto>
                        {AVISOS.map(({id, nome, apoio}) => (
                            <View key={id} style={[estilos.linha, {minHeight: 58}]}>
                                <View style={{flex: 1}}>
                                    <Texto tipo="forte">{nome}</Texto>
                                    <Texto tipo="apoio">{apoio}</Texto>
                                </View>
                                <Switch
                                    accessibilityLabel={nome}
                                    value={avisos[id]}
                                    onValueChange={() => trocarAviso(id)}
                                    trackColor={{true: marca.cor, false: cores.bordaCampo}}
                                    thumbColor={cores.branco}
                                    {...{activeThumbColor: cores.branco}}
                                />
                            </View>
                        ))}
                    </Cartao>
                    {escritorios.map((e) => (
                        <Cartao key={e.id} style={{gap: 12}}>
                            <Texto tipo="subtitulo">{e.nome}</Texto>
                            {[["E-mail para documentos", e.emailDocumentos], ["Horário de atendimento", e.horario]].map(([rotulo, valor]) => !!valor && (
                                <View key={rotulo}>
                                    <Texto tipo="apoio">{rotulo}</Texto>
                                    <Texto selectable>{valor}</Texto>
                                </View>
                            ))}
                        </Cartao>
                    ))}
                </Coluna>
            </ScrollView>
            <Rodape><Botao titulo="Sair" variante="contorno" cor={marca.cor} onPress={sair}/></Rodape>
        </View>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 20, gap: 18},
    linha: {flexDirection: "row", alignItems: "center", gap: 14},
});
