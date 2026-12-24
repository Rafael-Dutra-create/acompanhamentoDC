import {Component} from "react";
import {Stack} from "expo-router";


export default class AuthLayout extends Component{
    render(){
        return(
            <Stack>
                <Stack.Screen name="login" options={{headerShown: false}}/>
                <Stack.Screen name="register" options={{headerShown: false}}/>
                <Stack.Screen name="escritorio" options={{headerShown: false}}/>
                <Stack.Screen name="esqueci-senha" options={{headerShown: false}}/>
                <Stack.Screen name="redefinir-senha" options={{headerShown: false}}/>
            </Stack>
        )
    }
}