import {useLocalSearchParams} from "expo-router";

export default function withParams(Component: any) {
    return function Wrapper(props: any) {
        const params = useLocalSearchParams();
        return <Component {...props} params={params} />
    }
}