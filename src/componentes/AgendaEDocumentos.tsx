import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {ReactNode, useCallback, useEffect, useState} from "react";
import {Pressable, StyleSheet, View} from "react-native";
import {useConversas} from "@/src/contexto/Conversas";
import {mensagemDeErro} from "@/src/servicos/api";
import {proximosDoEscritorio} from "@/src/servicos/compromissos";
import {listarPedidosDoEscritorio, marcarRecebido} from "@/src/servicos/documentos";
import {cores} from "@/src/tema";
import {horaCurta} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {LinhaCompromisso} from "./compromissos";
import {noDia, problemaNoEmail, Selo} from "./documentos";
import {Erro} from "./equipe";
import {Secao} from "./largas";
import {Botao, Texto} from "./ui";

// Cartões do Início com o que depende do escritório inteiro.

const QUANTOS = 5;

export function useAgendaEDocumentos(escritorioId: number) {
    const {ouvir} = useConversas();
    const {dados, erro, recarregar} = useDados(useCallback(async () => {
        const [datas, conferir, faltam] = await Promise.all([
            proximosDoEscritorio(escritorioId),
            listarPedidosDoEscritorio(escritorioId, "enviado"),
            listarPedidosDoEscritorio(escritorioId, "pendente", "refazer"),
        ]);
        return {id: escritorioId, datas, conferir, faltam};
    }, [escritorioId]));
    useEffect(() => ouvir((evento) => {
        if (evento.tipo === "pedido.mudou" || evento.tipo === "documento.status") void recarregar();
    }), [ouvir, recarregar]);
    // Ao trocar de escritório, não mostra os dados do anterior enquanto os novos não chegam.
    return {dados: dados?.id === escritorioId ? dados : null, erro, recarregar};
}

type Tela = ReturnType<typeof useAgendaEDocumentos>;

const Resto = ({total}: {total: number}) => (total > QUANTOS ? <Texto tipo="apoio">E mais {total - QUANTOS}.</Texto> : null);

function Item({onPress, children}: {onPress: () => void; children: ReactNode}) {
    return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed}) => [{flex: 1, minWidth: 0}, pressed && {opacity: 0.7}]}>{children}</Pressable>;
}

const abrirDocumentos = (id: number) => router.push({pathname: "/advogado/processo/documentos", params: {id}});

export function ProximasDatas({dados}: Pick<Tela, "dados">) {
    if (!dados?.datas.length) return null;
    return (
        <Secao titulo="Próximas datas" style={{gap: 0}}>
            {dados.datas.slice(0, QUANTOS).map((c) => (
                <View key={c.id} style={estilos.linha}>
                    <Item onPress={() => router.push({pathname: "/advogado/processo/[id]", params: {id: c.processo_id}})}>
                        <LinhaCompromisso
                            data={c.data} area={c.area}
                            titulo={c.clientes.join(", ") || c.processo}
                            apoio={`${c.titulo}, às ${horaCurta(c.hora)}`}
                            fim={<Ionicons name="chevron-forward" size={20} color={cores.tinta}/>}
                        />
                    </Item>
                </View>
            ))}
            <Resto total={dados.datas.length}/>
        </Secao>
    );
}

export function ParaConferir({dados, recarregar, cor}: Pick<Tela, "dados" | "recarregar"> & {cor: string}) {
    const [ocupado, setOcupado] = useState<number>();
    const [falha, setFalha] = useState("");
    if (!dados?.conferir.length) return null;
    const receber = async (id: number) => {
        setFalha("");
        setOcupado(id);
        try {
            await marcarRecebido(id);
        } catch (e) {
            setFalha(mensagemDeErro(e));
        }
        await recarregar();
        setOcupado(undefined);
    };
    return (
        <Secao titulo="Documentos para conferir no e-mail" style={{gap: 0}}>
            <Erro>{falha}</Erro>
            {dados.conferir.slice(0, QUANTOS).map((p) => (
                <View key={p.id} style={estilos.linha}>
                    <Item onPress={() => abrirDocumentos(p.processo_id)}>
                        <Texto tipo="forte">{p.nome}</Texto>
                        <Texto tipo="apoio">{p.cliente}, {(problemaNoEmail(p) || noDia(p.envio?.created_at ?? p.atualizado_em)).toLowerCase()}</Texto>
                    </Item>
                    <Botao compacto titulo="Marcar recebido" variante="contorno" cor={cor} rotulo={`Marcar recebido: ${p.nome}, de ${p.cliente}`} disabled={ocupado !== undefined} onPress={() => void receber(p.id)}/>
                </View>
            ))}
            <Resto total={dados.conferir.length}/>
        </Secao>
    );
}

export function FaltaEnviar({dados}: Pick<Tela, "dados">) {
    if (!dados?.faltam.length) return null;
    return (
        <Secao titulo="Falta o cliente enviar" style={{gap: 0}}>
            {dados.faltam.slice(0, QUANTOS).map((p) => (
                <View key={p.id} style={estilos.linha}>
                    <Item onPress={() => abrirDocumentos(p.processo_id)}>
                        <View style={estilos.dentro}>
                            <View style={{flex: 1, minWidth: 0}}>
                                <Texto tipo="forte">{p.nome}</Texto>
                                <Texto tipo="apoio">{p.cliente}</Texto>
                            </View>
                            <Selo status={p.status}/>
                        </View>
                    </Item>
                </View>
            ))}
            <Resto total={dados.faltam.length}/>
        </Secao>
    );
}

const estilos = StyleSheet.create({
    linha: {flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 8, borderTopWidth: 1, borderTopColor: cores.linha},
    dentro: {flexDirection: "row", alignItems: "center", gap: 10},
});
