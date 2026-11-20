import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { cosine } from './embeddings.js';
import type { Chunk, DocumentMeta } from './types.js';

export interface StoredChunk extends Chunk {
    embedding: number[];
}

interface Snapshot {
    version: 1;
    embedderId: string;
    documents: DocumentMeta[];
    chunks: StoredChunk[];
}

/**
 * Small in-process vector store persisted as one JSON file. Exact (brute-force) cosine
 * search is fast enough for thousands of chunks and keeps the project dependency-free;
 * swap for pgvector / a vector DB when the corpus grows.
 */
export class VectorStore {
    private documents = new Map<string, DocumentMeta>();
    private chunks: StoredChunk[] = [];

    constructor(
        readonly embedderId: string,
        private readonly file?: string,
    ) {}

    /** Loads the snapshot. Returns false when missing or built with another embedder. */
    async load(): Promise<boolean> {
        if (!this.file) return false;
        let raw: string;
        try {
            raw = await readFile(this.file, 'utf8');
        } catch {
            return false;
        }
        const snapshot = JSON.parse(raw) as Snapshot;
        if (snapshot.embedderId !== this.embedderId) {
            console.warn(
                `[rag] index was built with ${snapshot.embedderId}, current embedder is ${this.embedderId}; ignoring it`,
            );
            return false;
        }
        this.documents = new Map(snapshot.documents.map(d => [d.id, d]));
        this.chunks = snapshot.chunks;
        return true;
    }

    /** Atomic write: temp file + rename, so a crash never leaves a half-written index. */
    async save(): Promise<void> {
        if (!this.file) return;
        const snapshot: Snapshot = {
            version: 1,
            embedderId: this.embedderId,
            documents: [...this.documents.values()],
            chunks: this.chunks,
        };
        await mkdir(path.dirname(this.file), { recursive: true });
        const tmp = `${this.file}.${process.pid}.tmp`;
        await writeFile(tmp, JSON.stringify(snapshot));
        await rename(tmp, this.file);
    }

    add(doc: DocumentMeta, chunks: StoredChunk[]): void {
        this.remove(doc.id);
        this.documents.set(doc.id, doc);
        this.chunks.push(...chunks);
    }

    remove(docId: string): boolean {
        const existed = this.documents.delete(docId);
        if (existed) this.chunks = this.chunks.filter(c => c.docId !== docId);
        return existed;
    }

    getDocument(id: string): DocumentMeta | undefined {
        return this.documents.get(id);
    }

    listDocuments(): DocumentMeta[] {
        return [...this.documents.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    allChunks(): readonly StoredChunk[] {
        return this.chunks;
    }

    search(query: number[], k: number, docIds?: string[]): { chunk: StoredChunk; score: number }[] {
        const filter = docIds?.length ? new Set(docIds) : undefined;
        return this.chunks
            .filter(c => !filter || filter.has(c.docId))
            .map(chunk => ({ chunk, score: cosine(query, chunk.embedding) }))
            .sort((a, b) => b.score - a.score)
            .slice(0, k);
    }
}
