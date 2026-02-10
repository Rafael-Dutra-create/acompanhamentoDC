import {Component} from "react";
import {Stack} from "expo-router";

export default class AdvogadoLayout extends Component{
    render(){
        return(
            <Stack>
                <Stack.Screen name="dashboard" options={{headerShown: false}}/>
                <Stack.Screen name="cliente/andamento" options={{headerShown: true, title: "Andamento"}}/>
                <Stack.Screen name="cliente/processos" options={{headerShown: true, title: "Processos"}}/>
                <Stack.Screen name="processos/novo" options={{headerShown: true, title: "Novo Processo"}}/>
            </Stack>
        )
    }
}