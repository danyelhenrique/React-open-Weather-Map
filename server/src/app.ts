import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';

import type { Config } from './config.js';
import type { KnowledgeBase } from './rag/knowledge-base.js';
import { documentRoutes, searchRoutes } from './routes/documents.js';
import { weatherRoutes } from './routes/weather.js';
import { createWeatherService, type WeatherService } from './weather/service.js';

export interface AppDeps {
    knowledgeBase: KnowledgeBase;
    weather?: WeatherService;
}

export function createApp(config: Config, deps: AppDeps) {
    const app = new Hono();
    const weather = deps.weather ?? createWeatherService(config.OPENWEATHER_API_KEY);

    app.use('*', logger());
    app.use('*', secureHeaders());
    app.use('/api/*', cors({ origin: config.CORS_ORIGIN }));

    app.get('/api/health', c => c.json({ status: 'ok', uptime: process.uptime() }));

    app.route('/api/weather', weatherRoutes(weather));
    app.route('/api/documents', documentRoutes(deps.knowledgeBase));
    app.route('/api/search', searchRoutes(deps.knowledgeBase));

    app.notFound(c => c.json({ error: 'Not found' }, 404));
    app.onError((err, c) => {
        console.error(err);
        return c.json({ error: 'Internal server error' }, 500);
    });

    return app;
}
