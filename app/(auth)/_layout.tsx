import {Component} from "react";
import {Stack} from "expo-router";


export default class AuthLayout extends Component{
    render(){
        return(
            <Stack>
                <Stack.Screen name="login" options={{headerShown: false}}/>
                <Stack.Screen name="register" options={{headerShown: false}}/>
            </Stack>
        )
    }
}