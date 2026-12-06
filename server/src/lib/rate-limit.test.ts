import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';

import { rateLimit } from './rate-limit.js';

describe('rateLimit', () => {
    it('allows `limit` requests per window, then 429s until the window resets', async () => {
        let now = 0;
        const app = new Hono()
            .use(rateLimit({ limit: 2, windowMs: 1000, now: () => now }))
            .get('/', c => c.text('ok'));

        expect((await app.request('/')).status).toBe(200);
        expect((await app.request('/')).status).toBe(200);
        const blocked = await app.request('/');
        expect(blocked.status).toBe(429);
        expect(blocked.headers.get('Retry-After')).toBe('1');

        now = 1000;
        expect((await app.request('/')).status).toBe(200);
    });
});
