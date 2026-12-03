import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Embedder } from '../src/rag/embeddings.js';
import { KnowledgeBase, type SearchOptions } from '../src/rag/knowledge-base.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export interface Question {
    q: string;
    doc: string;
    /** A phrase that must appear in a retrieved chunk for it to count as relevant. */
    expect: string;
}

export interface Metrics {
    mode: NonNullable<SearchOptions['mode']>;
    recallAt1: number;
    recallAt5: number;
    mrr: number;
    misses: string[];
}

export async function buildCorpus(embedder: Embedder): Promise<KnowledgeBase> {
    // Small chunks so each document yields several candidates and ranking actually matters.
    const kb = await KnowledgeBase.open(embedder, undefined, { chunkSize: 320, overlap: 40 });
    const dir = path.join(here, 'corpus');
    for (const file of (await readdir(dir)).sort()) {
        const text = await readFile(path.join(dir, file), 'utf8');
        const title = text.match(/^# (.+)$/m)?.[1] ?? file;
        await kb.ingest({ title, source: { type: 'text', name: file }, pages: [{ page: 1, text }] });
    }
    return kb;
}

export async function loadQuestions(): Promise<Question[]> {
    return JSON.parse(await readFile(path.join(here, 'questions.json'), 'utf8')) as Question[];
}

/** Recall@k and MRR, where a hit is a chunk from the right document containing the expected phrase. */
export async function evaluate(
    kb: KnowledgeBase,
    questions: Question[],
    mode: Metrics['mode'],
): Promise<Metrics> {
    let hit1 = 0;
    let hit5 = 0;
    let rr = 0;
    const misses: string[] = [];
    for (const { q, doc, expect } of questions) {
        const results = await kb.search(q, { k: 5, mode });
        const rank = results.findIndex(r => r.doc.title === doc && r.chunk.text.includes(expect));
        if (rank === 0) hit1++;
        if (rank >= 0) {
            hit5++;
            rr += 1 / (rank + 1);
        } else {
            misses.push(q);
        }
    }
    const n = questions.length;
    return { mode, recallAt1: hit1 / n, recallAt5: hit5 / n, mrr: rr / n, misses };
}
