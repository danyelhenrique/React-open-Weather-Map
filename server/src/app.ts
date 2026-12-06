import path from 'node:path';

import type Anthropic from '@anthropic-ai/sdk';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';

import { agentSettings, createAnthropicClient } from './agent/client.js';
import { listDocumentsTool, searchDocumentsTool } from './agent/tools/knowledge.js';
import { weatherTool } from './agent/tools/weather.js';
import { webSearchTool } from './agent/tools/web-search.js';
import type { Config } from './config.js';
import { rateLimit } from './lib/rate-limit.js';
import { chatRoutes } from './routes/chat.js';
import type { KnowledgeBase } from './rag/knowledge-base.js';
import { documentRoutes, searchRoutes } from './routes/documents.js';
import { weatherRoutes } from './routes/weather.js';
import { createWeatherService, type WeatherService } from './weather/service.js';

export interface AppDeps {
    knowledgeBase: KnowledgeBase;
    weather?: WeatherService;
    anthropic?: Anthropic;
}

export function createApp(config: Config, deps: AppDeps) {
    const app = new Hono();
    const weather = deps.weather ?? createWeatherService(config.OPENWEATHER_API_KEY);

    app.use('*', logger());
    app.use('*', secureHeaders());
    app.use('/api/*', cors({ origin: config.CORS_ORIGIN }));

    // The expensive endpoints: model calls and embedding work (the wildcard also covers /api/documents).
    app.post('/api/chat', rateLimit({ limit: config.CHAT_RATE_LIMIT, windowMs: 60_000 }));
    app.post('/api/documents/*', rateLimit({ limit: 20, windowMs: 60_000 }));

    app.get('/api/health', c => c.json({ status: 'ok', uptime: process.uptime() }));

    app.route('/api/weather', weatherRoutes(weather));
    app.route('/api/documents', documentRoutes(deps.knowledgeBase));
    app.route('/api/search', searchRoutes(deps.knowledgeBase));
    app.route(
        '/api/chat',
        chatRoutes({
            client: deps.anthropic ?? createAnthropicClient(),
            settings: agentSettings(config),
            tools: [
                weatherTool(weather),
                searchDocumentsTool(deps.knowledgeBase),
                listDocumentsTool(deps.knowledgeBase),
            ],
            serverTools: config.ENABLE_WEB_SEARCH ? [webSearchTool()] : [],
        }),
    );

    if (config.STATIC_DIR) {
        // Production: serve the built SPA and fall back to index.html for client-side routes.
        const root = path.relative(process.cwd(), path.resolve(config.STATIC_DIR));
        const spa = serveStatic({ root });
        const index = serveStatic({ path: path.join(root, 'index.html') });
        app.get('*', async (c, next) => (c.req.path.startsWith('/api/') ? next() : spa(c, next)));
        app.get('*', async (c, next) => (c.req.path.startsWith('/api/') ? next() : index(c, next)));
    }

    app.notFound(c => c.json({ error: 'Not found' }, 404));
    app.onError((err, c) => {
        console.error(err);
        return c.json({ error: 'Internal server error' }, 500);
    });

    return app;
}
