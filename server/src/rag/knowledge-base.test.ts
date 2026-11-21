import { describe, expect, it } from 'vitest';

import { HashingEmbedder } from './embeddings.js';
import { reciprocalRankFusion } from './fusion.js';
import { KnowledgeBase } from './knowledge-base.js';

describe('reciprocalRankFusion', () => {
    it('rewards items ranked well by several retrievers', () => {
        const fused = reciprocalRankFusion([
            ['a', 'b', 'c'],
            ['b', 'c', 'a'],
        ]);
        expect(fused[0]?.id).toBe('b');
    });
});

describe('KnowledgeBase', () => {
    async function seeded() {
        const kb = await KnowledgeBase.open(new HashingEmbedder());
        const heat = await kb.ingest({
            title: 'Heat safety guide',
            source: { type: 'pdf', filename: 'heat.pdf' },
            pages: [
                { page: 1, text: 'Drink water often during a heat wave and avoid the sun at noon.' },
                { page: 2, text: 'The heat index combines air temperature and relative humidity.' },
            ],
        });
        const flood = await kb.ingest({
            title: 'Flood preparedness',
            source: { type: 'url', url: 'https://example.org/floods' },
            pages: [{ page: 1, text: 'Never drive through flooded streets. Move to higher ground.' }],
        });
        return { kb, heat, flood };
    }

    it('ingests documents and records chunk counts', async () => {
        const { kb, heat } = await seeded();
        expect(heat.chunkCount).toBe(2);
        expect(kb.listDocuments()).toHaveLength(2);
    });

    it('finds the relevant page with hybrid search', async () => {
        const { kb } = await seeded();
        const [top] = await kb.search('what is the heat index humidity', { k: 3 });
        expect(top?.doc.title).toBe('Heat safety guide');
        expect(top?.chunk.page).toBe(2);
        expect(top?.chunk).not.toHaveProperty('embedding');
    });

    it('restricts results to the given documents', async () => {
        const { kb, flood } = await seeded();
        const hits = await kb.search('heat', { docIds: [flood.id] });
        expect(hits.every(h => h.doc.id === flood.id)).toBe(true);
    });

    it('removes documents from both indexes', async () => {
        const { kb, heat } = await seeded();
        await kb.remove(heat.id);
        const hits = await kb.search('heat index humidity', { mode: 'keyword' });
        expect(hits.some(h => h.doc.id === heat.id)).toBe(false);
    });
});
