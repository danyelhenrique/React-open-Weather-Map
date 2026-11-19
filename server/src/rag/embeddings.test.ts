import { describe, expect, it, vi } from 'vitest';

import { cosine, HashingEmbedder, VoyageEmbedder } from './embeddings.js';

describe('cosine', () => {
    it('is 1 for identical direction and 0 for orthogonal vectors', () => {
        expect(cosine([1, 2], [2, 4])).toBeCloseTo(1);
        expect(cosine([1, 0], [0, 1])).toBe(0);
        expect(cosine([0, 0], [1, 1])).toBe(0);
    });
});

describe('HashingEmbedder', () => {
    it('places related texts closer than unrelated ones', async () => {
        const e = new HashingEmbedder();
        const [q, related, unrelated] = await e.embed([
            'heavy rain in Rio',
            'rain forecast for Rio de Janeiro',
            'chocolate cake recipe',
        ]);
        expect(cosine(q!, related!)).toBeGreaterThan(cosine(q!, unrelated!));
    });

    it('ignores accents', async () => {
        const [a, b] = await new HashingEmbedder().embed(['previsão', 'previsao']);
        expect(cosine(a!, b!)).toBeCloseTo(1);
    });
});

describe('VoyageEmbedder', () => {
    it('sends input_type and restores response order', async () => {
        const fetchImpl = vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    data: [
                        { index: 1, embedding: [0, 1] },
                        { index: 0, embedding: [1, 0] },
                    ],
                }),
            ),
        );
        const out = await new VoyageEmbedder('key', 'voyage-3.5', fetchImpl).embed(['a', 'b'], 'query');
        expect(out).toEqual([
            [1, 0],
            [0, 1],
        ]);
        const body = JSON.parse(fetchImpl.mock.calls[0]![1].body as string);
        expect(body).toMatchObject({ input_type: 'query', model: 'voyage-3.5' });
    });
});
