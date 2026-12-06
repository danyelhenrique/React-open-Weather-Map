import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context, MiddlewareHandler } from 'hono';

/**
 * Fixed-window, in-memory rate limiter keyed by client IP. Enough for a single instance;
 * use Redis or the platform's limiter when running several replicas.
 */
export function rateLimit({
    limit,
    windowMs,
    key = defaultKey,
    now = Date.now,
}: {
    limit: number;
    windowMs: number;
    key?: (c: Context) => string;
    now?: () => number;
}): MiddlewareHandler {
    const hits = new Map<string, { count: number; reset: number }>();

    return async (c, next) => {
        const t = now();
        if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset <= t) hits.delete(k);

        const id = key(c);
        const entry = hits.get(id);
        const current = entry && entry.reset > t ? entry : { count: 0, reset: t + windowMs };
        current.count++;
        hits.set(id, current);

        c.header('RateLimit-Limit', String(limit));
        c.header('RateLimit-Remaining', String(Math.max(0, limit - current.count)));
        if (current.count > limit) {
            c.header('Retry-After', String(Math.ceil((current.reset - t) / 1000)));
            return c.json({ error: 'Too many requests, please slow down.' }, 429);
        }
        await next();
    };
}

function defaultKey(c: Context): string {
    try {
        return getConnInfo(c).remote.address ?? 'unknown';
    } catch {
        return 'unknown'; // e.g. app.request() in tests, where there is no socket
    }
}
