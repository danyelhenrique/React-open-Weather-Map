import { describe, expect, it } from 'vitest';

import { createApp } from './app.js';
import { loadConfig } from './config.js';

describe('app', () => {
    const app = createApp(loadConfig({}));

    it('reports health', async () => {
        const res = await app.request('/api/health');
        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ status: 'ok' });
    });

    it('returns JSON 404s', async () => {
        const res = await app.request('/api/nope');
        expect(res.status).toBe(404);
    });
});
