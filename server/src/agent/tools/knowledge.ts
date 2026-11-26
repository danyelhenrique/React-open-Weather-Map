import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';

import type { KnowledgeBase } from '../../rag/knowledge-base.js';
import type { SearchHit } from '../../rag/types.js';
import { defineTool, type SourceRef } from './types.js';

export function sourceOf(hit: SearchHit): string {
    const { source } = hit.doc;
    if (source.type === 'url') return source.url;
    const name = source.type === 'pdf' ? source.filename : source.name;
    return hit.chunk.page ? `${name}#page=${hit.chunk.page}` : name;
}

function titleOf(hit: SearchHit): string {
    return hit.chunk.page ? `${hit.doc.title} (p. ${hit.chunk.page})` : hit.doc.title;
}

/**
 * Each passage becomes a `search_result` block with citations enabled, so Claude's answer
 * comes back with structured citations pointing at the exact passage — no regex-parsing
 * of "[1]" markers.
 */
export function toSearchResultBlocks(hits: SearchHit[]): Anthropic.Beta.BetaSearchResultBlockParam[] {
    return hits.map(hit => ({
        type: 'search_result',
        source: sourceOf(hit),
        title: titleOf(hit),
        content: [{ type: 'text', text: hit.chunk.text }],
        citations: { enabled: true },
    }));
}

export function searchDocumentsTool(kb: KnowledgeBase) {
    return defineTool({
        name: 'search_documents',
        description:
            "Search the user's uploaded documents (PDFs, web pages, notes) with hybrid semantic + keyword " +
            'retrieval. Returns the most relevant passages with their source and page. Phrase the query as ' +
            'the information you need; try a rephrased query if results are off-topic.',
        schema: z.object({
            query: z.string().min(2).max(500).describe('What to look for'),
            document_ids: z
                .array(z.string())
                .max(20)
                .optional()
                .describe('Restrict the search to these document ids (from list_documents)'),
            limit: z.number().int().min(1).max(10).optional().describe('Passages to return (default 6)'),
        }),
        async run({ query, document_ids, limit }) {
            const hits = await kb.search(query, { k: limit ?? 6, docIds: document_ids });
            if (hits.length === 0) {
                return {
                    content: 'No matching passages. The documents may not cover this topic.',
                    summary: `No passages for “${query}”`,
                };
            }
            const sources: SourceRef[] = hits.map(h => ({
                title: h.doc.title,
                source: sourceOf(h),
                page: h.chunk.page,
                snippet: h.chunk.text.slice(0, 240),
            }));
            return {
                content: toSearchResultBlocks(hits),
                summary: `${hits.length} passages for “${query}”`,
                sources,
            };
        },
    });
}

export function listDocumentsTool(kb: KnowledgeBase) {
    return defineTool({
        name: 'list_documents',
        description: 'List the documents in the knowledge base with their ids, titles, sources and sizes.',
        schema: z.object({}),
        async run() {
            const docs = kb.listDocuments().map(d => ({
                id: d.id,
                title: d.title,
                source: d.source,
                pages: d.pageCount,
                added: d.createdAt,
            }));
            return {
                content: docs.length ? JSON.stringify(docs) : 'The knowledge base is empty.',
                summary: `${docs.length} documents`,
            };
        },
    });
}
