import { useWeather } from '../../providers/WeatherProvider';
import { Animated } from '../Animated';
import Loading from '../Loading';
import WeatherDaily from '../WeatherDaily';
import { Container } from './styles';

const dayFormatter = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
});

export default function WeatherWeek({ delay }: { delay: number }) {
    const { forecast } = useWeather();

    return (
        <Animated animationIn="bounceInLeft" animationInDelay={delay}>
            <Container>
                {!forecast ? (
                    <Loading />
                ) : (
                    forecast.days.map(day => (
                        <WeatherDaily
                            key={day.date}
                            day={dayFormatter.format(new Date(`${day.date}T00:00:00Z`))}
                            temp={day.temp}
                            min={day.min}
                            max={day.max}
                        />
                    ))
                )}
            </Container>
        </Animated>
    );
}
