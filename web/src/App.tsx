import GlobalStyle, { Container } from './Global/styles';
import MainContainer from './components/Main';
import { WeatherProvider } from './providers/WeatherProvider';

export default function App() {
    return (
        <WeatherProvider>
            <Container>
                <GlobalStyle />
                <MainContainer />
            </Container>
        </WeatherProvider>
    );
}
