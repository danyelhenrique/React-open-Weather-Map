import { describe, expect, it, vi } from 'vitest';

import { WeatherError } from '../weather/openweather.js';
import type { Forecast } from '../weather/types.js';
import { weatherRoutes } from './weather.js';

const forecast = { city: { name: 'Rio de Janeiro', country: 'BR', lat: -22.9, lon: -43.2 } } as Forecast;

describe('GET /api/weather', () => {
    it('validates the query', async () => {
        const app = weatherRoutes({ getForecast: vi.fn() });
        expect((await app.request('/')).status).toBe(400);
        expect((await app.request('/?lat=200&lon=0')).status).toBe(400);
    });

    it('returns the forecast for a city', async () => {
        const getForecast = vi.fn().mockResolvedValue(forecast);
        const res = await weatherRoutes({ getForecast }).request('/?city=Rio');
        expect(res.status).toBe(200);
        expect(getForecast).toHaveBeenCalledWith({ city: 'Rio' }, expect.anything());
    });

    it('maps upstream 404 to 404', async () => {
        const getForecast = vi.fn().mockRejectedValue(new WeatherError('City not found', 404));
        const res = await weatherRoutes({ getForecast }).request('/?city=Nowhere');
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({ error: 'City not found' });
    });
});
