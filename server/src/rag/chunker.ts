import type { ParsedDocument } from './types.js';

export interface ChunkOptions {
    /** Target maximum characters per chunk. */
    chunkSize?: number;
    /** Characters repeated from the end of the previous chunk. */
    overlap?: number;
}

export interface TextChunk {
    text: string;
    page?: number;
}

const SEPARATORS = ['\n\n', '\n', '. ', '; ', ', ', ' '];

/**
 * Splits text recursively on the coarsest separator that yields pieces under `chunkSize`
 * (paragraph → line → sentence → word), so chunks break on natural boundaries.
 */
function splitRecursive(text: string, chunkSize: number, separators: string[]): string[] {
    if (text.length <= chunkSize) return [text];
    const [sep, ...rest] = separators;
    if (sep === undefined) {
        // No separator left: hard cut.
        const out: string[] = [];
        for (let i = 0; i < text.length; i += chunkSize) out.push(text.slice(i, i + chunkSize));
        return out;
    }
    const parts = text.split(sep);
    if (parts.length === 1) return splitRecursive(text, chunkSize, rest);

    const pieces: string[] = [];
    parts.forEach((part, i) => {
        const piece = i < parts.length - 1 ? part + sep : part;
        if (piece.length > chunkSize) pieces.push(...splitRecursive(piece, chunkSize, rest));
        else if (piece.length > 0) pieces.push(piece);
    });
    return pieces;
}

/** Greedily packs pieces into chunks and prepends a word-aligned tail of the previous chunk. */
function pack(pieces: string[], chunkSize: number, overlap: number): string[] {
    const chunks: string[] = [];
    let current = '';
    for (const piece of pieces) {
        if (current.length + piece.length > chunkSize && current.length > 0) {
            chunks.push(current.trim());
            const tail = current.slice(-overlap);
            const wordStart = tail.indexOf(' ');
            current = overlap > 0 && wordStart >= 0 ? tail.slice(wordStart + 1) : '';
        }
        current += piece;
    }
    if (current.trim()) chunks.push(current.trim());
    return chunks;
}

export function chunkText(text: string, { chunkSize = 900, overlap = 150 }: ChunkOptions = {}): string[] {
    if (overlap >= chunkSize) throw new Error('overlap must be smaller than chunkSize');
    const clean = text.trim();
    if (!clean) return [];
    return pack(splitRecursive(clean, chunkSize - overlap, SEPARATORS), chunkSize, overlap);
}

/** Chunks a document page by page so every chunk maps to exactly one page for citations. */
export function chunkDocument(doc: ParsedDocument, options?: ChunkOptions): TextChunk[] {
    return doc.pages.flatMap(({ page, text }) =>
        chunkText(text, options).map(chunk => ({
            text: chunk,
            page: doc.source.type === 'pdf' ? page : undefined,
        })),
    );
}
