import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { VectorStore, type StoredChunk } from './vector-store.js';
import type { DocumentMeta } from './types.js';

const meta = (id: string): DocumentMeta => ({
    id,
    title: id,
    source: { type: 'text', name: id },
    pageCount: 1,
    chunkCount: 1,
    createdAt: new Date().toISOString(),
});
const chunk = (docId: string, embedding: number[]): StoredChunk => ({
    id: `${docId}:0`,
    docId,
    index: 0,
    text: docId,
    embedding,
});

const dirs: string[] = [];
afterEach(async () => {
    await Promise.all(dirs.splice(0).map(d => rm(d, { recursive: true, force: true })));
});

describe('VectorStore', () => {
    it('ranks by cosine similarity and filters by document', () => {
        const store = new VectorStore('test');
        store.add(meta('a'), [chunk('a', [1, 0])]);
        store.add(meta('b'), [chunk('b', [0.7, 0.7])]);
        expect(store.search([1, 0], 2).map(h => h.chunk.docId)).toEqual(['a', 'b']);
        expect(store.search([1, 0], 2, ['b']).map(h => h.chunk.docId)).toEqual(['b']);
    });

    it('replaces a document re-added with the same id and removes it', () => {
        const store = new VectorStore('test');
        store.add(meta('a'), [chunk('a', [1, 0])]);
        store.add(meta('a'), [chunk('a', [0, 1])]);
        expect(store.allChunks()).toHaveLength(1);
        expect(store.remove('a')).toBe(true);
        expect(store.allChunks()).toHaveLength(0);
        expect(store.remove('a')).toBe(false);
    });

    it('persists and reloads, but ignores an index from another embedder', async () => {
        const dir = await mkdtemp(path.join(tmpdir(), 'vs-'));
        dirs.push(dir);
        const file = path.join(dir, 'index.json');
        const store = new VectorStore('emb-1', file);
        store.add(meta('a'), [chunk('a', [1, 0])]);
        await store.save();

        const reloaded = new VectorStore('emb-1', file);
        expect(await reloaded.load()).toBe(true);
        expect(reloaded.listDocuments().map(d => d.id)).toEqual(['a']);

        expect(await new VectorStore('emb-2', file).load()).toBe(false);
    });
});
