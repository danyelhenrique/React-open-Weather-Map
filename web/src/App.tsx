import GlobalStyle, { Container } from './Global/styles';
import Assistant from './assistant/Assistant';
import MainContainer from './components/Main';
import { WeatherProvider } from './providers/WeatherProvider';

export default function App() {
    return (
        <WeatherProvider>
            <Container>
                <GlobalStyle />
                <MainContainer />
                <Assistant />
            </Container>
        </WeatherProvider>
    );
}
