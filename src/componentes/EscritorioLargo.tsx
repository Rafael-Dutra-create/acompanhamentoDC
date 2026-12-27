import {router} from "expo-router";
import {useCallback, useState} from "react";
import {Pressable, StyleSheet, Text, View} from "react-native";
import {useEquipe} from "@/src/contexto/Equipe";
import {useSessao} from "@/src/contexto/Sessao";
import {mensagemDeErro} from "@/src/servicos/api";
import {buscarEscritorio, DadosDoEscritorio, listarMembros, mudarEscritorio, PAPEIS} from "@/src/servicos/equipe";
import {buscarAssinatura, buscarPlanos} from "@/src/servicos/escritorio";
import {cores, fontes, MarcaId, marcas} from "@/src/tema";
import {useDados} from "@/src/utils/useDados";
import {SeloAssinatura} from "./assinatura";
import {Erro, Espera, Opcoes} from "./equipe";
import {Colunas, Pagina, Par, Secao, Tabela} from "./largas";
import {LogoEscritorio} from "./LogoEscritorio";
import {EmailESenha} from "./EmailESenha";
import {SecaoPrivacidade} from "./legal";
import {MeusDados} from "./MeusDados";
import {Botao, Campo, Texto} from "./ui";
import {useMarca} from "./useMarca";

function Dados({atuais, cor, podeMudar}: {atuais: DadosDoEscritorio; cor: string; podeMudar: boolean}) {
    const {atualizar} = useSessao();
    const {escritorio} = useEquipe();
    const [salvos, setSalvos] = useState({nome: atuais.nome, telefone: atuais.telefone ?? "", email_documentos: atuais.email_documentos, horario_atendimento: atuais.horario_atendimento ?? ""});
    const [dados, setDados] = useState(salvos);
    const [erros, setErros] = useState<Partial<typeof dados>>({});
    const [aviso, setAviso] = useState("");
    const [pronto, setPronto] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const mudou = JSON.stringify(dados) !== JSON.stringify(salvos);

    if (!podeMudar) {
        return (
            <Secao titulo="Dados do escritório">
                <View><Texto tipo="apoio">Nome</Texto><Texto tipo="forte">{salvos.nome}</Texto></View>
                {!!salvos.telefone && <View><Texto tipo="apoio">Telefone</Texto><Texto selectable tipo="forte">{salvos.telefone}</Texto></View>}
                <View><Texto tipo="apoio">E-mail que recebe os documentos</Texto><Texto selectable tipo="forte">{salvos.email_documentos}</Texto></View>
                {!!salvos.horario_atendimento && <View><Texto tipo="apoio">Horário de atendimento</Texto><Texto tipo="forte">{salvos.horario_atendimento}</Texto></View>}
            </Secao>
        );
    }

    const campo = (chave: keyof typeof dados) => ({
        value: dados[chave],
        erro: erros[chave],
        onChangeText: (valor: string) => {
            setDados((d) => ({...d, [chave]: valor}));
            setErros((e) => ({...e, [chave]: undefined}));
            setPronto(false);
        },
    });

    const salvar = async () => {
        const limpos = {nome: dados.nome.trim(), telefone: dados.telefone.trim(), email_documentos: dados.email_documentos.trim(), horario_atendimento: dados.horario_atendimento.trim()};
        const novos: typeof erros = {};
        if (limpos.nome.length < 3) novos.nome = "Digite o nome do escritório.";
        if (limpos.telefone.replace(/\D/g, "").length < 10) novos.telefone = "Digite o telefone com DDD.";
        if (!/^\S+@\S+\.\S+$/.test(limpos.email_documentos)) novos.email_documentos = "Digite um e-mail válido.";
        setErros(novos);
        if (Object.keys(novos).length > 0) return;
        setAviso("");
        setOcupado(true);
        try {
            await mudarEscritorio(escritorio.id, limpos);
            setDados(limpos);
            setSalvos(limpos);
            setPronto(true);
            // O nome também aparece no menu. Se a busca falhar, ele muda na próxima.
            await atualizar().catch(() => undefined);
        } catch (e) {
            setAviso(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    return (
        <Secao titulo="Dados do escritório">
            <Par lado>
                <Campo rotulo="Nome do escritório" {...campo("nome")}/>
                <Campo rotulo="Telefone" keyboardType="phone-pad" {...campo("telefone")}/>
            </Par>
            <Campo rotulo="E-mail que recebe os documentos" keyboardType="email-address" autoCapitalize="none" {...campo("email_documentos")}/>
            <Campo rotulo="Horário de atendimento (opcional)" placeholder="Segunda a sexta, das 9h às 18h" maxLength={200} {...campo("horario_atendimento")}/>
            <Erro>{aviso}</Erro>
            <View style={estilos.salvar}>
                {pronto && <Texto tipo="apoio" accessibilityLiveRegion="polite">Dados salvos</Texto>}
                <Botao compacto titulo={ocupado ? "Salvando…" : "Salvar"} cor={cor} disabled={ocupado || !mudou} onPress={() => void salvar()}/>
            </View>
        </Secao>
    );
}

function Assinatura({cor}: {cor: string}) {
    const {escritorio} = useEquipe();
    const {dados, erro, recarregar} = useDados(useCallback(async () => {
        const [a, planos] = await Promise.all([buscarAssinatura(escritorio.id), buscarPlanos()]);
        return {a, plano: planos.find((p) => p.codigo === a.plano)?.nome};
    }, [escritorio.id]));
    const a = dados?.a;
    return (
        <Secao titulo="Assinatura">
            {(!a || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
            {a && (
                <>
                    <View style={estilos.linha}>
                        <Texto tipo="forte" style={{flex: 1, fontSize: 18}}>
                            {a.cortesia ? "Cortesia" : a.plano ? `Plano ${dados.plano}${a.ciclo === "anual" ? ", anual" : ""}` : "Teste grátis"}
                        </Texto>
                        <SeloAssinatura assinatura={a}/>
                    </View>
                    <Texto>{a.limite === null ? "Processos sem limite." : `Até ${a.limite} processos ativos. Você tem ${a.processos}.`}</Texto>
                    <Botao compacto titulo="Ver assinatura" variante="contorno" cor={cor} style={{alignSelf: "flex-start"}} onPress={() => router.push({pathname: "/assinatura", params: {escritorio: escritorio.id}})}/>
                </>
            )}
        </Secao>
    );
}

function Marca() {
    const {escritorio} = useEquipe();
    const {marca, logo, ocupado, erro, mudou, escolherCor, escolherLogo, tirarLogo, salvar} = useMarca();
    const {cor} = marcas[marca];
    return (
        <>
            <Secao titulo="Logo do escritório">
                <View style={[estilos.logo, {backgroundColor: cor}]}><LogoEscritorio escritorio={{nome: escritorio.nome, logo}}/></View>
                {!logo && <Texto tipo="forte" style={{fontSize: 15}}>Sem logo, aparece o nome em branco.</Texto>}
                <View style={estilos.linha}>
                    <Botao compacto titulo={logo ? "Trocar logo" : "Enviar PNG"} icone={logo ? "image-outline" : "add"} variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={() => void escolherLogo()}/>
                    {!!logo && <Botao compacto titulo="Tirar logo" variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={tirarLogo}/>}
                </View>
                <Texto tipo="apoio">PNG com fundo transparente, até 2 MB. Aparece no menu e para os clientes.</Texto>
            </Secao>
            <Secao titulo="Cor do escritório">
                <Texto tipo="apoio">Aparece no menu e nos botões, para você e seus clientes.</Texto>
                <View accessibilityRole="radiogroup" accessibilityLabel="Cor do escritório" style={estilos.cores}>
                    {(Object.keys(marcas) as MarcaId[]).map((id) => (
                        <Pressable
                            key={id}
                            accessibilityRole="radio"
                            accessibilityLabel={marcas[id].nome}
                            aria-checked={id === marca}
                            onPress={() => escolherCor(id)}
                            style={[estilos.cor, id === marca && {borderColor: marcas[id].cor}]}
                        >
                            <View style={[estilos.amostra, {backgroundColor: marcas[id].cor}]}/>
                            <Text style={estilos.nomeCor}>{marcas[id].nome}</Text>
                        </Pressable>
                    ))}
                </View>
            </Secao>
            <Erro>{erro}</Erro>
            <Botao titulo={ocupado ? "Salvando…" : "Salvar marca"} cor={cor} disabled={ocupado || !mudou} onPress={() => void salvar()}/>
        </>
    );
}

export function EscritorioLargo() {
    const {usuario, equipe, escritorios: comoCliente} = useSessao();
    const {escritorio, trocar} = useEquipe();
    const {cor} = marcas[escritorio.marca];
    const admin = escritorio.papel === "admin";
    const {dados, erro, recarregar} = useDados(useCallback(async () => {
        const [atuais, membros] = await Promise.all([buscarEscritorio(escritorio.id), listarMembros(escritorio.id)]);
        return {atuais, membros};
    }, [escritorio.id]));

    return (
        <Pagina
            titulo="Escritório"
            apoio="Dados, equipe, cor e assinatura"
            acoes={comoCliente.length > 0 && <Botao compacto titulo="Ver meus processos como cliente" variante="contorno" cor={cor} onPress={() => router.replace("/cliente/processos")}/>}
        >
            {equipe.length > 1 && <Opcoes rotulo="Escritório em uso" opcoes={equipe} valor={escritorio.id} mudar={trocar}/>}
            {(!dados || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
            <Colunas lado={admin && <Marca/>}>
                {dados && <Dados atuais={dados.atuais} cor={cor} podeMudar={admin}/>}
                {dados && (
                    <Secao titulo="Equipe" acao={admin && <Botao compacto titulo="Gerenciar equipe" variante="contorno" cor={cor} onPress={() => router.push("/advogado/equipe")}/>}>
                        <Tabela
                            colunas={["Nome", "E-mail", "Papel"]}
                            larguras={[2.5, 3, 1.6]}
                            linhas={dados.membros.map((m) => ({id: m.id, celulas: [m.user_id === usuario?.id ? `${m.nome} (você)` : m.nome, m.email, PAPEIS[m.papel].nome]}))}
                        />
                    </Secao>
                )}
                <Assinatura cor={cor}/>
                <MeusDados cor={cor} suave={marcas[escritorio.marca].suave}/>
                <EmailESenha cor={cor}/>
                <SecaoPrivacidade/>
            </Colunas>
        </Pagina>
    );
}

const estilos = StyleSheet.create({
    linha: {flexDirection: "row", alignItems: "center", gap: 12},
    salvar: {flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 12},
    logo: {minHeight: 96, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 16, justifyContent: "center"},
    cores: {flexDirection: "row", flexWrap: "wrap", gap: 8},
    cor: {flexGrow: 1, flexBasis: "45%", minHeight: 52, borderRadius: 12, borderWidth: 2, borderColor: cores.fundo, backgroundColor: cores.fundo, padding: 5, flexDirection: "row", alignItems: "center", gap: 10},
    amostra: {width: 38, height: 38, borderRadius: 8},
    nomeCor: {fontFamily: fontes.semi, fontSize: 15, color: cores.tinta},
});
