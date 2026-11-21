// Small PT/EN stopword list: enough to stop "de", "the", "para" from dominating scores.
const STOPWORDS = new Set(
    (
        'a o as os um uma de da do das dos em no na nos nas por para com sem e ou que se ao aos à às é ser ' +
        'the a an of to in on at for with and or is are was were be by as it this that from'
    ).split(' '),
);

export function tokenize(text: string): string[] {
    return (
        text
            .toLowerCase()
            .normalize('NFD')
            .replace(/\p{Diacritic}/gu, '')
            .match(/[\p{L}\p{N}]+/gu)
            ?.filter(t => t.length > 1 && !STOPWORDS.has(t)) ?? []
    );
}

interface Posting {
    id: string;
    length: number;
    tf: Map<string, number>;
}

/** Okapi BM25 over chunk texts. Catches exact terms (names, numbers, jargon) embeddings blur. */
export class Bm25Index {
    private docs = new Map<string, Posting>();
    private df = new Map<string, number>();
    private totalLength = 0;

    constructor(
        private readonly k1 = 1.2,
        private readonly b = 0.75,
    ) {}

    get size(): number {
        return this.docs.size;
    }

    add(id: string, text: string): void {
        this.remove(id);
        const tokens = tokenize(text);
        const tf = new Map<string, number>();
        for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
        for (const t of tf.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
        this.docs.set(id, { id, length: tokens.length, tf });
        this.totalLength += tokens.length;
    }

    remove(id: string): void {
        const doc = this.docs.get(id);
        if (!doc) return;
        for (const t of doc.tf.keys()) {
            const n = (this.df.get(t) ?? 1) - 1;
            if (n <= 0) this.df.delete(t);
            else this.df.set(t, n);
        }
        this.totalLength -= doc.length;
        this.docs.delete(id);
    }

    search(query: string, k: number, filter?: (id: string) => boolean): { id: string; score: number }[] {
        const terms = [...new Set(tokenize(query))];
        if (terms.length === 0 || this.docs.size === 0) return [];
        const N = this.docs.size;
        const avgdl = this.totalLength / N || 1;
        const idf = new Map(
            terms.map(t => {
                const n = this.df.get(t) ?? 0;
                return [t, Math.log(1 + (N - n + 0.5) / (n + 0.5))];
            }),
        );

        const results: { id: string; score: number }[] = [];
        for (const doc of this.docs.values()) {
            if (filter && !filter(doc.id)) continue;
            let score = 0;
            for (const t of terms) {
                const f = doc.tf.get(t);
                if (!f) continue;
                score +=
                    (idf.get(t) ?? 0) *
                    ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * doc.length) / avgdl)));
            }
            if (score > 0) results.push({ id: doc.id, score });
        }
        return results.sort((a, b) => b.score - a.score).slice(0, k);
    }
}
