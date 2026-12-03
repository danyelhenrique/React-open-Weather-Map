import { describe, expect, it } from 'vitest';

import { HashingEmbedder } from '../src/rag/embeddings.js';
import { buildCorpus, evaluate, loadQuestions } from './retrieval.js';

// Regression guard with the offline embedder; run `npm run eval` for real embeddings.
describe('retrieval eval (hashing embedder)', () => {
    it('hybrid search finds the right passage in the top 5 for most questions', async () => {
        const kb = await buildCorpus(new HashingEmbedder());
        const questions = await loadQuestions();
        const hybrid = await evaluate(kb, questions, 'hybrid');
        const vector = await evaluate(kb, questions, 'vector');
        expect(hybrid.recallAt5).toBeGreaterThanOrEqual(0.8);
        expect(hybrid.mrr).toBeGreaterThanOrEqual(vector.mrr - 1e-9);
    });
});
