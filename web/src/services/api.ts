import type { Forecast, Location } from './types';

export class ApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(path, init);
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new ApiError(body.error ?? `Request failed (${res.status})`, res.status);
    return body as T;
}

export function fetchForecast(location: Location, signal?: AbortSignal): Promise<Forecast> {
    const params =
        'city' in location
            ? new URLSearchParams({ city: location.city })
            : new URLSearchParams({ lat: String(location.lat), lon: String(location.lon) });
    return request<Forecast>(`/api/weather?${params}`, { signal });
}
