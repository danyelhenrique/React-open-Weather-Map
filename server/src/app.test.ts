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

describe('static hosting', async () => {
    const { mkdtemp, writeFile } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const path = await import('node:path');
    const dir = await mkdtemp(path.join(tmpdir(), 'web-'));
    await writeFile(path.join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
    const app = createApp(loadConfig({ STATIC_DIR: dir }), {
        knowledgeBase: await KnowledgeBase.open(new HashingEmbedder()),
    });

    it('serves the SPA for client routes but keeps API 404s as JSON', async () => {
        const page = await app.request('/some/client/route');
        expect(page.status).toBe(200);
        expect(await page.text()).toContain('id="root"');
        const api = await app.request('/api/missing');
        expect(api.status).toBe(404);
        expect(await api.json()).toEqual({ error: 'Not found' });
    });
});
