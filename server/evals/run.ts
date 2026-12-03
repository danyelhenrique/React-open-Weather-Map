/**
 * Retrieval eval: `npm run eval -w server` (EMBEDDINGS_PROVIDER=local|voyage|hashing).
 * Prints recall@1, recall@5 and MRR for hybrid, vector-only and keyword-only search.
 */
import { createEmbedder } from '../src/rag/embeddings.js';
import { buildCorpus, evaluate, loadQuestions } from './retrieval.js';

const provider = (process.env.EMBEDDINGS_PROVIDER ?? 'local') as 'local' | 'voyage' | 'hashing';
const embedder = createEmbedder({ provider, voyageApiKey: process.env.VOYAGE_API_KEY });
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

const kb = await buildCorpus(embedder);
const questions = await loadQuestions();
console.log(`Embedder: ${embedder.id} · ${questions.length} questions\n`);

const rows = [];
for (const mode of ['hybrid', 'vector', 'keyword'] as const) {
    const m = await evaluate(kb, questions, mode);
    rows.push({ mode, 'recall@1': pct(m.recallAt1), 'recall@5': pct(m.recallAt5), MRR: m.mrr.toFixed(3) });
    if (m.misses.length) console.log(`${mode} misses:\n  - ${m.misses.join('\n  - ')}\n`);
}
console.table(rows);
