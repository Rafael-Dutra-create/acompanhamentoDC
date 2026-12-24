import {useLocalSearchParams} from "expo-router";
import {useState} from "react";
import {DocumentosCliente} from "@/src/componentes/DocumentosCliente";
import {Opcoes} from "@/src/componentes/equipe";
import {Pagina} from "@/src/componentes/largas";
import {irParaProcessos, NaoEncontrado} from "@/src/componentes/NaoEncontrado";
import {SemProcessos} from "@/src/componentes/PastaProcesso";
import {useProcesso, useSessao} from "@/src/contexto/Sessao";
import {marcas} from "@/src/tema";

/** Aberta pelo menu, vem sem `idProcesso` e começa pelo processo em que falta documento. */
export default function Documentos() {
    const {idProcesso} = useLocalSearchParams<{idProcesso?: string}>();
    const {processos} = useSessao();
    // Não acompanha as mudanças: enviar o último documento não pode trocar o processo na tela.
    const [primeiro] = useState(() => (processos.find((p) => p.documentosPendentes > 0) ?? processos.at(0))?.id);
    const [escolhido, setEscolhido] = useState<number>();
    const id = idProcesso ?? String(escolhido ?? primeiro);
    const encontrado = useProcesso(id);
    if (!encontrado) return idProcesso || processos.length > 0 ? <NaoEncontrado/> : <Pagina titulo="Documentos"><SemProcessos/></Pagina>;
    const {processo, escritorio} = encontrado;
    return (
        <DocumentosCliente
            key={processo.id}
            processoId={processo.id}
            processo={processo.titulo}
            cor={marcas[escritorio.marca].cor}
            doMenu={!idProcesso}
            seletor={!idProcesso && processos.length > 1 && <Opcoes rotulo="Processo" opcoes={processos.map((p) => ({id: p.id, nome: p.titulo}))} valor={processo.id} mudar={setEscolhido}/>}
            aoVoltarSemHistorico={irParaProcessos}
        />
    );
}
