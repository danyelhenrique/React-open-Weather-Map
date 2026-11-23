import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';

import type { KnowledgeBase } from '../rag/knowledge-base.js';
import { normalizeText, parsePdf } from '../rag/pdf.js';
import type { ParsedDocument } from '../rag/types.js';
import { fetchUrlDocument, UrlIngestError } from '../rag/url.js';

const MAX_UPLOAD = 20 * 1024 * 1024;

async function parseUpload(file: File): Promise<ParsedDocument> {
    const name = file.name || 'upload';
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (file.type === 'application/pdf' || /\.pdf$/i.test(name)) return parsePdf(bytes, name);
    if (/^text\//.test(file.type) || /\.(txt|md|markdown)$/i.test(name)) {
        return {
            title: name.replace(/\.(txt|md|markdown)$/i, ''),
            source: { type: 'text', name },
            pages: [{ page: 1, text: normalizeText(new TextDecoder().decode(bytes)) }],
        };
    }
    throw new UnsupportedFileError(`Unsupported file type: ${file.type || name}`);
}

class UnsupportedFileError extends Error {}

const UrlBody = z.object({ url: z.url({ protocol: /^https?$/ }) });
const SearchQuery = z.object({
    q: z.string().trim().min(1).max(500),
    k: z.coerce.number().int().min(1).max(20).default(6),
    mode: z.enum(['hybrid', 'vector', 'keyword']).default('hybrid'),
});

export function documentRoutes(kb: KnowledgeBase) {
    return new Hono()
        .get('/', c => c.json({ documents: kb.listDocuments() }))

        .post(
            '/',
            bodyLimit({
                maxSize: MAX_UPLOAD,
                onError: c => c.json({ error: 'File too large (max 20 MB)' }, 413),
            }),
            async c => {
                const form = await c.req.parseBody();
                const file = form.file;
                if (!(file instanceof File))
                    return c.json({ error: 'Send the document in a "file" form field' }, 400);
                try {
                    const document = await kb.ingest(await parseUpload(file));
                    return c.json({ document }, 201);
                } catch (err) {
                    if (err instanceof UnsupportedFileError) return c.json({ error: err.message }, 415);
                    if (err instanceof Error) return c.json({ error: err.message }, 422);
                    throw err;
                }
            },
        )

        .post('/url', async c => {
            const body = UrlBody.safeParse(await c.req.json().catch(() => null));
            if (!body.success) return c.json({ error: 'Body must be {"url": "https://..."}' }, 400);
            try {
                const document = await kb.ingest(await fetchUrlDocument(body.data.url));
                return c.json({ document }, 201);
            } catch (err) {
                if (err instanceof UrlIngestError) return c.json({ error: err.message }, 422);
                throw err;
            }
        })

        .delete('/:id', async c => {
            const removed = await kb.remove(c.req.param('id'));
            return removed ? c.body(null, 204) : c.json({ error: 'Document not found' }, 404);
        });
}

export function searchRoutes(kb: KnowledgeBase) {
    return new Hono().get('/', async c => {
        const query = SearchQuery.safeParse(c.req.query());
        if (!query.success) return c.json({ error: 'Provide ?q=' }, 400);
        const { q, k, mode } = query.data;
        return c.json({ results: await kb.search(q, { k, mode }) });
    });
}
