import { describe, expect, it } from 'vitest';

import { TtlCache } from './ttl-cache.js';

describe('TtlCache', () => {
    it('expires entries after the TTL', () => {
        let now = 0;
        const cache = new TtlCache<number>(100, 10, () => now);
        cache.set('a', 1);
        now = 99;
        expect(cache.get('a')).toBe(1);
        now = 100;
        expect(cache.get('a')).toBeUndefined();
    });

    it('evicts the oldest entry past capacity', () => {
        const cache = new TtlCache<number>(1000, 2);
        cache.set('a', 1);
        cache.set('b', 2);
        cache.set('c', 3);
        expect(cache.get('a')).toBeUndefined();
        expect(cache.get('c')).toBe(3);
    });
});
