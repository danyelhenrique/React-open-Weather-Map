import { z } from 'zod';

import type { WeatherService } from '../../weather/service.js';
import { defineTool } from './types.js';

export function weatherTool(weather: WeatherService) {
    return defineTool({
        name: 'get_weather_forecast',
        description:
            'Get current conditions and a 5-day daily forecast (min/max/mean °C, humidity %, pressure hPa, ' +
            'wind m/s, description) for a city. Use for any question about present or upcoming weather.',
        schema: z.object({
            city: z
                .string()
                .min(1)
                .max(100)
                .describe("City name, optionally with ISO country code to disambiguate, e.g. 'Porto,PT'"),
        }),
        async run({ city }, { signal }) {
            const f = await weather.getForecast({ city }, signal);
            const data = {
                location: `${f.city.name}, ${f.city.country}`,
                current: f.current,
                daily: f.days.map(({ icon: _icon, ...day }) => day),
            };
            return {
                content: JSON.stringify(data),
                summary: `${data.location}: ${f.current.temp}°C, ${f.current.description}`,
            };
        },
    });
}
