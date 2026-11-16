import { TtlCache } from '../lib/ttl-cache.js';
import { fetchForecast, WeatherError } from './openweather.js';
import type { Forecast, Location } from './types.js';

export interface WeatherService {
    getForecast(location: Location, signal?: AbortSignal): Promise<Forecast>;
}

function cacheKey(location: Location): string {
    return 'city' in location
        ? `city:${location.city.trim().toLowerCase()}`
        : `geo:${location.lat.toFixed(2)},${location.lon.toFixed(2)}`;
}

export function createWeatherService(apiKey: string | undefined, ttlMs = 10 * 60_000): WeatherService {
    const cache = new TtlCache<Forecast>(ttlMs);
    return {
        async getForecast(location, signal) {
            if (!apiKey) throw new WeatherError('OPENWEATHER_API_KEY is not configured', 503);
            const key = cacheKey(location);
            const cached = cache.get(key);
            if (cached) return cached;
            const forecast = await fetchForecast(location, apiKey, signal);
            cache.set(key, forecast);
            return forecast;
        },
    };
}
