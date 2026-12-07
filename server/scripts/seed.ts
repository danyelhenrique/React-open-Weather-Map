/**
 * Indexes the sample corpus (evals/corpus) into the local knowledge base so the assistant
 * has documents to answer from on a fresh install. Skips documents already indexed.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadConfig } from '../src/config.js';
import { createEmbedder } from '../src/rag/embeddings.js';
import { KnowledgeBase } from '../src/rag/knowledge-base.js';

const config = loadConfig();
const corpus = path.join(path.dirname(fileURLToPath(import.meta.url)), '../evals/corpus');
const embedder = createEmbedder({
    provider: config.EMBEDDINGS_PROVIDER,
    voyageApiKey: config.VOYAGE_API_KEY,
});
const kb = await KnowledgeBase.open(embedder, path.resolve(config.DATA_DIR, 'index.json'));
const existing = new Set(kb.listDocuments().map(d => d.title));

for (const file of (await readdir(corpus)).sort()) {
    const text = await readFile(path.join(corpus, file), 'utf8');
    const title = text.match(/^# (.+)$/m)?.[1] ?? file;
    if (existing.has(title)) {
        console.log(`skip   ${title}`);
        continue;
    }
    const doc = await kb.ingest({ title, source: { type: 'text', name: file }, pages: [{ page: 1, text }] });
    console.log(`added  ${title} (${doc.chunkCount} chunks)`);
}
console.log(`\n${kb.listDocuments().length} documents indexed with ${embedder.id}`);
