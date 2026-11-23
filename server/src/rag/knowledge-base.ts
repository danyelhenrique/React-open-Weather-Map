import { randomUUID } from 'node:crypto';

import { Bm25Index } from './bm25.js';
import { chunkDocument, type ChunkOptions } from './chunker.js';
import type { Embedder } from './embeddings.js';
import { reciprocalRankFusion } from './fusion.js';
import type { DocumentMeta, ParsedDocument, SearchHit } from './types.js';
import { VectorStore, type StoredChunk } from './vector-store.js';

export interface SearchOptions {
    k?: number;
    docIds?: string[];
    mode?: 'hybrid' | 'vector' | 'keyword';
}

/**
 * Ingestion + hybrid retrieval. Each chunk is embedded with its document title prepended
 * ("contextual chunk header") so a chunk that never names its subject still retrieves.
 */
export class KnowledgeBase {
    private readonly bm25 = new Bm25Index();
    private readonly byId = new Map<string, StoredChunk>();
    /** Serializes writes so concurrent uploads never interleave index saves. */
    private writes: Promise<unknown> = Promise.resolve();

    constructor(
        private readonly embedder: Embedder,
        private readonly store: VectorStore,
        private readonly chunkOptions?: ChunkOptions,
    ) {
        this.reindex();
    }

    static async open(
        embedder: Embedder,
        file?: string,
        chunkOptions?: ChunkOptions,
    ): Promise<KnowledgeBase> {
        const store = new VectorStore(embedder.id, file);
        await store.load();
        return new KnowledgeBase(embedder, store, chunkOptions);
    }

    private reindex() {
        this.byId.clear();
        for (const c of this.store.allChunks()) {
            this.byId.set(c.id, c);
            this.bm25.add(c.id, c.text);
        }
    }

    listDocuments(): DocumentMeta[] {
        return this.store.listDocuments();
    }

    getDocument(id: string): DocumentMeta | undefined {
        return this.store.getDocument(id);
    }

    private exclusive<T>(fn: () => Promise<T>): Promise<T> {
        const run = this.writes.then(fn, fn);
        this.writes = run.catch(() => undefined);
        return run;
    }

    ingest(doc: ParsedDocument): Promise<DocumentMeta> {
        return this.exclusive(() => this.ingestNow(doc));
    }

    remove(docId: string): Promise<boolean> {
        return this.exclusive(() => this.removeNow(docId));
    }

    private async ingestNow(doc: ParsedDocument): Promise<DocumentMeta> {
        const pieces = chunkDocument(doc, this.chunkOptions);
        if (pieces.length === 0) throw new Error('Document has no text to index');

        const id = randomUUID();
        const embeddings = await this.embedder.embed(
            pieces.map(p => `${doc.title}\n${p.text}`),
            'document',
        );
        const chunks: StoredChunk[] = pieces.map((p, index) => ({
            id: `${id}:${index}`,
            docId: id,
            index,
            text: p.text,
            page: p.page,
            embedding: embeddings[index]!,
        }));
        const meta: DocumentMeta = {
            id,
            title: doc.title,
            source: doc.source,
            pageCount: doc.pages.length,
            chunkCount: chunks.length,
            createdAt: new Date().toISOString(),
        };

        this.store.add(meta, chunks);
        for (const c of chunks) {
            this.byId.set(c.id, c);
            this.bm25.add(c.id, c.text);
        }
        await this.store.save();
        return meta;
    }

    private async removeNow(docId: string): Promise<boolean> {
        const chunkIds = this.store
            .allChunks()
            .filter(c => c.docId === docId)
            .map(c => c.id);
        if (!this.store.remove(docId)) return false;
        for (const id of chunkIds) {
            this.byId.delete(id);
            this.bm25.remove(id);
        }
        await this.store.save();
        return true;
    }

    async search(
        query: string,
        { k = 6, docIds, mode = 'hybrid' }: SearchOptions = {},
    ): Promise<SearchHit[]> {
        if (this.byId.size === 0) return [];
        const candidates = Math.max(k * 4, 20);
        const filter = docIds?.length ? new Set(docIds) : undefined;

        const vectorRanking =
            mode === 'keyword'
                ? []
                : this.store
                      .search((await this.embedder.embed([query], 'query'))[0]!, candidates, docIds)
                      .map(h => h.chunk.id);
        const keywordRanking =
            mode === 'vector'
                ? []
                : this.bm25
                      .search(query, candidates, filter && (id => filter.has(this.byId.get(id)?.docId ?? '')))
                      .map(h => h.id);

        return reciprocalRankFusion([vectorRanking, keywordRanking])
            .slice(0, k)
            .flatMap(({ id, score }) => {
                const stored = this.byId.get(id);
                const doc = stored && this.store.getDocument(stored.docId);
                if (!stored || !doc) return [];
                const { embedding: _embedding, ...chunk } = stored;
                return [{ chunk, doc, score }];
            });
    }
}
