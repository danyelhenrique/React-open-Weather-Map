import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';

import { fetchForecast, WeatherError } from '../services/openweather';
import type { Forecast, Location } from '../services/types';

const DEFAULT_LOCATION: Location = { city: 'Rio de Janeiro' };
const API_KEY = import.meta.env.VITE_OPENWEATHER_API_KEY ?? '';

type Status = 'idle' | 'loading' | 'success' | 'error';

interface WeatherContextValue {
    forecast?: Forecast;
    status: Status;
    error?: string;
    load: (location: Location) => Promise<void>;
}

const WeatherContext = createContext<WeatherContextValue | null>(null);

export function WeatherProvider({ children }: { children: ReactNode }) {
    const [forecast, setForecast] = useState<Forecast>();
    const [status, setStatus] = useState<Status>('idle');
    const [error, setError] = useState<string>();
    const inflight = useRef<AbortController | null>(null);

    const load = useCallback(async (location: Location) => {
        inflight.current?.abort();
        const controller = new AbortController();
        inflight.current = controller;
        setStatus('loading');
        try {
            const data = await fetchForecast(location, API_KEY, controller.signal);
            setForecast(data);
            setError(undefined);
            setStatus('success');
        } catch (err) {
            if (controller.signal.aborted) return;
            setError(err instanceof WeatherError ? err.message : 'Could not load the forecast');
            setStatus('error');
        }
    }, []);

    useEffect(() => {
        if (!('geolocation' in navigator)) {
            void load(DEFAULT_LOCATION);
            return;
        }
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => void load({ lat: coords.latitude, lon: coords.longitude }),
            () => void load(DEFAULT_LOCATION),
            { timeout: 8000 },
        );
        return () => inflight.current?.abort();
    }, [load]);

    const value = useMemo(() => ({ forecast, status, error, load }), [forecast, status, error, load]);
    return <WeatherContext.Provider value={value}>{children}</WeatherContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components -- hook is colocated with its provider
export function useWeather(): WeatherContextValue {
    const ctx = useContext(WeatherContext);
    if (!ctx) throw new Error('useWeather must be used inside <WeatherProvider>');
    return ctx;
}
