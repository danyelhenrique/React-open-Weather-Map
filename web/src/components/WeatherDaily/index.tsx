import { Container, MinMax } from './styles';

interface Props {
    day: string;
    temp: number;
    min: number;
    max: number;
}

export default function WeatherDaily({ day, temp, min, max }: Props) {
    return (
        <Container>
            <h4>{day}</h4>
            <div>
                <strong>
                    <span>{Math.round(temp)}°C</span>
                </strong>
                <MinMax>
                    <span>
                        Min<p>{Math.round(min)}</p>
                    </span>
                    <span>
                        Max<p>{Math.round(max)}</p>
                    </span>
                </MinMax>
            </div>
        </Container>
    );
}
