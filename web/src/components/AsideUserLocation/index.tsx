import { WiCloudyWindy } from 'react-icons/wi';

import { useWeather } from '../../providers/WeatherProvider';
import { Animated } from '../Animated';
import Loading from '../Loading';
import { Container, Country, Temperature } from './styles';

export default function AsideUserLocation({ delay }: { delay: number }) {
    const { forecast } = useWeather();
    if (!forecast) return <Loading />;

    return (
        <Animated animationIn="slideInLeft" animationInDelay={delay}>
            <Container>
                <WiCloudyWindy />
                <Country>
                    <h5>{forecast.city.country}</h5>
                    <small>{forecast.city.name}</small>
                </Country>
                <Temperature>
                    <strong>{forecast.current.temp}°C</strong>
                </Temperature>
            </Container>
        </Animated>
    );
}
