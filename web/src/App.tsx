import GlobalStyle, { Container } from './Global/styles';
import AssistantPanel from './assistant/AssistantPanel';
import MainContainer from './components/Main';
import { WeatherProvider } from './providers/WeatherProvider';

export default function App() {
    return (
        <WeatherProvider>
            <Container>
                <GlobalStyle />
                <MainContainer />
                <AssistantPanel />
            </Container>
        </WeatherProvider>
    );
}
