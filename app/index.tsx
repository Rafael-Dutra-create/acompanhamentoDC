
import { Component } from 'react';
import { Redirect } from 'expo-router';

export default class Index extends Component {
    render() {
        return <Redirect href="/(auth)/login" />;
    }
}