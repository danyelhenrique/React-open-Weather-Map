export type DocumentSource =
    { type: 'pdf'; filename: string } | { type: 'url'; url: string } | { type: 'text'; name: string };

/** A document normalized to plain text, split by page when the format has pages. */
export interface ParsedDocument {
    title: string;
    source: DocumentSource;
    pages: { page: number; text: string }[];
}

export interface DocumentMeta {
    id: string;
    title: string;
    source: DocumentSource;
    pageCount: number;
    chunkCount: number;
    createdAt: string;
}

export interface Chunk {
    id: string;
    docId: string;
    /** Position of the chunk inside its document. */
    index: number;
    text: string;
    /** 1-based page the chunk starts on (PDFs only). */
    page?: number;
}

export interface SearchHit {
    chunk: Chunk;
    doc: DocumentMeta;
    score: number;
}
