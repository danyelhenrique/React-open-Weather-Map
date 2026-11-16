import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';

import type { Config } from './config.js';

export function createApp(config: Config) {
    const app = new Hono();

    app.use('*', logger());
    app.use('*', secureHeaders());
    app.use('/api/*', cors({ origin: config.CORS_ORIGIN }));

    app.get('/api/health', c => c.json({ status: 'ok', uptime: process.uptime() }));

    app.notFound(c => c.json({ error: 'Not found' }, 404));
    app.onError((err, c) => {
        console.error(err);
        return c.json({ error: 'Internal server error' }, 500);
    });

    return app;
}
