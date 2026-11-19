export type EmbedKind = 'document' | 'query';

export interface Embedder {
    /** Stable identifier; the index is rebuilt when it changes. */
    readonly id: string;
    embed(texts: string[], kind: EmbedKind): Promise<number[][]>;
}

export function cosine(a: number[], b: number[]): number {
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (let i = 0; i < a.length; i++) {
        const x = a[i]!;
        const y = b[i]!;
        dot += x * y;
        na += x * x;
        nb += y * y;
    }
    return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

function l2normalize(v: number[]): number[] {
    const norm = Math.hypot(...v);
    return norm === 0 ? v : v.map(x => x / norm);
}

/**
 * Local, offline embeddings via transformers.js (ONNX). The default model is multilingual,
 * so Portuguese questions retrieve English documents and vice versa. E5 models expect
 * `query:` / `passage:` prefixes.
 */
export class TransformersEmbedder implements Embedder {
    readonly id: string;
    private extractor?: Promise<(texts: string[], opts: object) => Promise<{ tolist(): number[][] }>>;

    constructor(
        private readonly model = 'Xenova/multilingual-e5-small',
        private readonly batchSize = 16,
    ) {
        this.id = `transformers:${model}`;
    }

    private load() {
        this.extractor ??= import('@huggingface/transformers').then(
            ({ pipeline }) =>
                pipeline('feature-extraction', this.model, { dtype: 'q8' }) as unknown as Promise<
                    (texts: string[], opts: object) => Promise<{ tolist(): number[][] }>
                >,
        );
        return this.extractor;
    }

    async embed(texts: string[], kind: EmbedKind): Promise<number[][]> {
        const extractor = await this.load();
        const prefix = this.model.includes('e5') ? (kind === 'query' ? 'query: ' : 'passage: ') : '';
        const out: number[][] = [];
        for (let i = 0; i < texts.length; i += this.batchSize) {
            const batch = texts.slice(i, i + this.batchSize).map(t => prefix + t);
            const tensor = await extractor(batch, { pooling: 'mean', normalize: true });
            out.push(...tensor.tolist());
        }
        return out;
    }
}

/** Hosted embeddings from Voyage AI (Anthropic's recommended embeddings provider). */
export class VoyageEmbedder implements Embedder {
    readonly id: string;

    constructor(
        private readonly apiKey: string,
        private readonly model = 'voyage-3.5',
        private readonly fetchImpl: typeof fetch = fetch,
    ) {
        this.id = `voyage:${model}`;
    }

    async embed(texts: string[], kind: EmbedKind): Promise<number[][]> {
        const out: number[][] = [];
        for (let i = 0; i < texts.length; i += 128) {
            const res = await this.fetchImpl('https://api.voyageai.com/v1/embeddings', {
                method: 'POST',
                headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
                body: JSON.stringify({ model: this.model, input: texts.slice(i, i + 128), input_type: kind }),
            });
            if (!res.ok) throw new Error(`Voyage embeddings failed: ${res.status} ${await res.text()}`);
            const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
            out.push(...json.data.sort((a, b) => a.index - b.index).map(d => d.embedding));
        }
        return out;
    }
}

/**
 * Deterministic feature-hashing embedder (bag of words + character trigrams).
 * No model download: used in tests and as a zero-dependency fallback.
 */
export class HashingEmbedder implements Embedder {
    readonly id: string;

    constructor(private readonly dimensions = 512) {
        this.id = `hashing:${dimensions}`;
    }

    private hash(token: string): number {
        let h = 2166136261;
        for (let i = 0; i < token.length; i++) {
            h ^= token.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    async embed(texts: string[]): Promise<number[][]> {
        return texts.map(text => {
            const v = new Array<number>(this.dimensions).fill(0);
            const words = text
                .toLowerCase()
                .normalize('NFD')
                .replace(/\p{Diacritic}/gu, '')
                .match(/\p{L}[\p{L}\p{N}]*/gu);
            for (const word of words ?? []) {
                v[this.hash(word) % this.dimensions]! += 1;
                const padded = ` ${word} `;
                for (let i = 0; i < padded.length - 2; i++) {
                    v[this.hash(padded.slice(i, i + 3)) % this.dimensions]! += 0.5;
                }
            }
            return l2normalize(v);
        });
    }
}

export function createEmbedder(opts: {
    provider: 'local' | 'voyage' | 'hashing';
    voyageApiKey?: string;
}): Embedder {
    switch (opts.provider) {
        case 'voyage':
            if (!opts.voyageApiKey)
                throw new Error('VOYAGE_API_KEY is required for EMBEDDINGS_PROVIDER=voyage');
            return new VoyageEmbedder(opts.voyageApiKey);
        case 'hashing':
            return new HashingEmbedder();
        default:
            return new TransformersEmbedder();
    }
}
