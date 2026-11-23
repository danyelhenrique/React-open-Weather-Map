import { describe, expect, it } from 'vitest';

import { HashingEmbedder } from '../rag/embeddings.js';
import { KnowledgeBase } from '../rag/knowledge-base.js';
import { makePdf } from '../test/make-pdf.js';
import { documentRoutes, searchRoutes } from './documents.js';

async function setup() {
    const kb = await KnowledgeBase.open(new HashingEmbedder());
    return { kb, docs: documentRoutes(kb), search: searchRoutes(kb) };
}

function upload(bytes: Uint8Array, name: string, type: string) {
    const form = new FormData();
    form.append('file', new File([bytes], name, { type }));
    return { method: 'POST', body: form };
}

describe('document routes', () => {
    it('uploads a PDF, lists it, searches it and deletes it', async () => {
        const { docs, search } = await setup();
        const pdf = await makePdf([['Frost warnings are issued below 3 degrees Celsius.']], 'Frost Manual');

        const created = await docs.request('/', upload(pdf, 'frost.pdf', 'application/pdf'));
        expect(created.status).toBe(201);
        const { document } = (await created.json()) as { document: { id: string; title: string } };
        expect(document.title).toBe('Frost Manual');

        const list = (await (await docs.request('/')).json()) as { documents: unknown[] };
        expect(list.documents).toHaveLength(1);

        const found = (await (await search.request('/?q=frost%20warnings')).json()) as {
            results: { chunk: { page: number } }[];
        };
        expect(found.results[0]?.chunk.page).toBe(1);

        expect((await docs.request(`/${document.id}`, { method: 'DELETE' })).status).toBe(204);
        expect((await docs.request(`/${document.id}`, { method: 'DELETE' })).status).toBe(404);
    });

    it('accepts markdown and rejects unsupported types', async () => {
        const { docs } = await setup();
        const md = new TextEncoder().encode('# Notes\nUV index peaks at noon.');
        expect((await docs.request('/', upload(md, 'notes.md', 'text/markdown'))).status).toBe(201);
        expect(
            (await docs.request('/', upload(new Uint8Array([1, 2]), 'x.exe', 'application/octet-stream')))
                .status,
        ).toBe(415);
    });

    it('validates URL bodies', async () => {
        const { docs } = await setup();
        const res = await docs.request('/url', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ url: 'ftp://example.com' }),
        });
        expect(res.status).toBe(400);
    });
});
