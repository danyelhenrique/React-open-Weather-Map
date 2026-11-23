import { describe, expect, it } from 'vitest';

import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { HashingEmbedder } from './rag/embeddings.js';
import { KnowledgeBase } from './rag/knowledge-base.js';

describe('app', async () => {
    const app = createApp(loadConfig({}), { knowledgeBase: await KnowledgeBase.open(new HashingEmbedder()) });

    it('reports health', async () => {
        const res = await app.request('/api/health');
        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ status: 'ok' });
    });

    it('returns JSON 404s', async () => {
        const res = await app.request('/api/nope');
        expect(res.status).toBe(404);
    });

    it('mounts the document routes', async () => {
        const res = await app.request('/api/documents');
        expect(await res.json()).toEqual({ documents: [] });
    });
});
