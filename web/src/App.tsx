import GlobalStyle, { Container } from './Global/styles';
import MainContainer from './components/Main';
import { ApiProviders } from './providers';

export default function App() {
    return (
        <ApiProviders>
            <Container>
                <GlobalStyle />
                <MainContainer />
            </Container>
        </ApiProviders>
    );
}
