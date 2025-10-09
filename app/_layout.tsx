import { Stack } from "expo-router";
import {Component} from "react";

export default class RootLayout extends Component {
  render(){
        return (
            <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="/(auth)" />
            </Stack>
        );
    }
}

