import {Component} from "react";
import {Stack} from "expo-router";

export default class ClienteLayout extends Component{
    render(){
        return(
            <Stack>
                <Stack.Screen name="processos" options={{headerShown: false}}/>
            </Stack>
        )
    }
}