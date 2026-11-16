import type { DailyForecast } from './types.js';

/** One 3-hour slot from OpenWeather's `/data/2.5/forecast`. */
export interface OwmForecastItem {
    dt: number;
    main: { temp: number; temp_min: number; temp_max: number; humidity: number; pressure: number };
    wind: { speed: number };
    weather: { description: string; icon: string }[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function mostFrequent<T>(xs: T[]): T {
    const counts = new Map<T, number>();
    let best = xs[0] as T;
    for (const x of xs) {
        const c = (counts.get(x) ?? 0) + 1;
        counts.set(x, c);
        if (c > (counts.get(best) ?? 0)) best = x;
    }
    return best;
}

/**
 * Collapses 3-hourly slots into one entry per local calendar day.
 * `tzOffsetSeconds` is the city's UTC offset (OpenWeather's `city.timezone`).
 */
export function aggregateDaily(items: OwmForecastItem[], tzOffsetSeconds = 0): DailyForecast[] {
    const byDay = new Map<string, OwmForecastItem[]>();
    for (const item of items) {
        const day = new Date((item.dt + tzOffsetSeconds) * 1000).toISOString().slice(0, 10);
        const bucket = byDay.get(day) ?? [];
        bucket.push(item);
        byDay.set(day, bucket);
    }

    return [...byDay.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, slots]) => {
            const weather = slots.map(s => s.weather[0]).filter(w => w !== undefined);
            const description = mostFrequent(weather.map(w => w.description));
            return {
                date,
                min: round1(Math.min(...slots.map(s => s.main.temp_min))),
                max: round1(Math.max(...slots.map(s => s.main.temp_max))),
                temp: round1(mean(slots.map(s => s.main.temp))),
                humidity: Math.round(mean(slots.map(s => s.main.humidity))),
                pressure: Math.round(mean(slots.map(s => s.main.pressure))),
                windSpeed: round1(mean(slots.map(s => s.wind.speed))),
                description,
                icon: weather.find(w => w.description === description)?.icon ?? '01d',
            };
        });
}
