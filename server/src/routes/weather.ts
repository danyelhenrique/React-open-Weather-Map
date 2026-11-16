import { Hono } from 'hono';
import { z } from 'zod';

import { WeatherError } from '../weather/openweather.js';
import type { WeatherService } from '../weather/service.js';

const QuerySchema = z.union([
    z.object({ city: z.string().trim().min(1).max(100) }),
    z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180) }),
]);

export function weatherRoutes(weather: WeatherService) {
    return new Hono().get('/', async c => {
        const query = QuerySchema.safeParse(c.req.query());
        if (!query.success) return c.json({ error: 'Provide ?city= or ?lat=&lon=' }, 400);
        try {
            return c.json(await weather.getForecast(query.data, c.req.raw.signal));
        } catch (err) {
            if (err instanceof WeatherError) {
                const status = err.status === 404 ? 404 : err.status === 503 ? 503 : 502;
                return c.json({ error: err.message }, status);
            }
            throw err;
        }
    });
}
