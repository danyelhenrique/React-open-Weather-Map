import { MdBeachAccess } from 'react-icons/md';
import { WiHumidity, WiStrongWind, WiThermometer } from 'react-icons/wi';

import { useWeather } from '../../providers/WeatherProvider';
import { Animated } from '../Animated';
import Loading from '../Loading';
import { Container, Wrap } from './styles';

export default function AsideDetails({ delay }: { delay: number }) {
    const { forecast } = useWeather();
    if (!forecast) return <Loading />;

    const { humidity, pressure, windSpeed, description } = forecast.current;

    return (
        <Animated animationIn="slideInRight" animationInDelay={delay}>
            <Container>
                <Wrap>
                    <WiHumidity />
                    <div>
                        <small>Humidity</small>
                        <span> {humidity}%</span>
                    </div>
                </Wrap>
                <Wrap>
                    <WiThermometer />
                    <div>
                        <small>Air Pressure</small>
                        <span> {pressure} hPa</span>
                    </div>
                </Wrap>
                <Wrap>
                    <WiStrongWind />
                    <div>
                        <small>Wind Speed</small>
                        <span> {windSpeed} m/s</span>
                    </div>
                </Wrap>
                <Wrap>
                    <MdBeachAccess />
                    <div>
                        <p>{description}</p>
                    </div>
                </Wrap>
            </Container>
        </Animated>
    );
}
