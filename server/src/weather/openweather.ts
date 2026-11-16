import { aggregateDaily, type OwmForecastItem } from './forecast.js';
import type { Forecast, Location } from './types.js';

const BASE_URL = 'https://api.openweathermap.org/data/2.5';

export class WeatherError extends Error {
    constructor(
        message: string,
        readonly status?: number,
    ) {
        super(message);
        this.name = 'WeatherError';
    }
}

interface OwmCurrent {
    name: string;
    sys: { country: string };
    coord: { lat: number; lon: number };
    main: { temp: number; feels_like: number; humidity: number; pressure: number };
    wind: { speed: number };
    weather: { description: string; icon: string }[];
}

interface OwmForecast {
    city: { timezone: number };
    list: OwmForecastItem[];
}

function locationParams(location: Location): Record<string, string> {
    return 'city' in location
        ? { q: location.city }
        : { lat: String(location.lat), lon: String(location.lon) };
}

async function getJson<T>(
    path: string,
    params: Record<string, string>,
    apiKey: string,
    signal?: AbortSignal,
): Promise<T> {
    const url = new URL(`${BASE_URL}/${path}`);
    url.search = new URLSearchParams({ ...params, units: 'metric', appid: apiKey }).toString();
    const res = await fetch(url, { signal });
    if (!res.ok) {
        throw new WeatherError(
            res.status === 404 ? 'City not found' : `OpenWeather error ${res.status}`,
            res.status,
        );
    }
    return (await res.json()) as T;
}

export async function fetchForecast(
    location: Location,
    apiKey: string,
    signal?: AbortSignal,
): Promise<Forecast> {
    const params = locationParams(location);
    const [current, forecast] = await Promise.all([
        getJson<OwmCurrent>('weather', params, apiKey, signal),
        getJson<OwmForecast>('forecast', params, apiKey, signal),
    ]);
    const now = current.weather[0];
    return {
        city: { name: current.name, country: current.sys.country, ...current.coord },
        current: {
            temp: Math.round(current.main.temp),
            feelsLike: Math.round(current.main.feels_like),
            humidity: current.main.humidity,
            pressure: current.main.pressure,
            windSpeed: current.wind.speed,
            description: now?.description ?? '',
            icon: now?.icon ?? '01d',
        },
        days: aggregateDaily(forecast.list, forecast.city.timezone),
    };
}
