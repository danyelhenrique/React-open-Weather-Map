import AsideDetails from '../AsideDetails';
import AsideUserLocation from '../AsideUserLocation';
import Search from '../Search';
import WeatherWeek from '../WeatherWeek';
import { AsideContainer, MainContainer, SearchContainer } from './styles';

export default function Main() {
    return (
        <MainContainer>
            <AsideContainer>
                <AsideUserLocation delay={200} />
                <SearchContainer>
                    <Search />
                </SearchContainer>
                <AsideDetails delay={400} />
            </AsideContainer>
            <WeatherWeek delay={600} />
        </MainContainer>
    );
}
