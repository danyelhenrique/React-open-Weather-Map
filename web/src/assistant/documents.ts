import { request } from '../services/api';

export type DocumentSource =
    { type: 'pdf'; filename: string } | { type: 'url'; url: string } | { type: 'text'; name: string };

export interface DocumentMeta {
    id: string;
    title: string;
    source: DocumentSource;
    pageCount: number;
    chunkCount: number;
    createdAt: string;
}

export async function listDocuments(): Promise<DocumentMeta[]> {
    return (await request<{ documents: DocumentMeta[] }>('/api/documents')).documents;
}

export async function uploadDocument(file: File): Promise<DocumentMeta> {
    const form = new FormData();
    form.append('file', file);
    return (await request<{ document: DocumentMeta }>('/api/documents', { method: 'POST', body: form }))
        .document;
}

export async function addUrl(url: string): Promise<DocumentMeta> {
    return (
        await request<{ document: DocumentMeta }>('/api/documents/url', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ url }),
        })
    ).document;
}

export async function deleteDocument(id: string): Promise<void> {
    const res = await fetch(`/api/documents/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error(`Delete failed (${res.status})`);
}
