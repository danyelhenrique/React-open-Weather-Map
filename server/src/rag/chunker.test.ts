import { describe, expect, it } from 'vitest';

import { chunkDocument, chunkText } from './chunker.js';

const paragraph = (n: number) =>
    Array.from({ length: n }, (_, i) => `Sentence number ${i} talks about rain and wind.`).join(' ');

describe('chunkText', () => {
    it('returns short text as a single chunk', () => {
        expect(chunkText('Short text.')).toEqual(['Short text.']);
    });

    it('returns nothing for blank input', () => {
        expect(chunkText('   \n ')).toEqual([]);
    });

    it('keeps every chunk within the size limit', () => {
        const chunks = chunkText(paragraph(80), { chunkSize: 300, overlap: 50 });
        expect(chunks.length).toBeGreaterThan(3);
        for (const c of chunks) expect(c.length).toBeLessThanOrEqual(300);
    });

    it('prefers paragraph boundaries', () => {
        const text = `${'a'.repeat(200)}\n\n${'b'.repeat(200)}`;
        const chunks = chunkText(text, { chunkSize: 300, overlap: 0 });
        expect(chunks).toEqual(['a'.repeat(200), 'b'.repeat(200)]);
    });

    it('overlaps consecutive chunks', () => {
        const chunks = chunkText(paragraph(40), { chunkSize: 300, overlap: 80 });
        for (let i = 1; i < chunks.length; i++) {
            const prevTail = chunks[i - 1]!.slice(-40);
            const firstWords = chunks[i]!.split(' ').slice(0, 3).join(' ');
            expect(chunks[i - 1]).toContain(firstWords);
            expect(prevTail.length).toBeGreaterThan(0);
        }
    });

    it('covers all of the original words', () => {
        const text = paragraph(60);
        const joined = chunkText(text, { chunkSize: 250, overlap: 40 }).join(' ');
        for (const word of new Set(text.split(/\s+/))) expect(joined).toContain(word);
    });

    it('hard-cuts text without separators', () => {
        const chunks = chunkText('x'.repeat(1000), { chunkSize: 300, overlap: 0 });
        expect(chunks.every(c => c.length <= 300)).toBe(true);
        expect(chunks.join('')).toHaveLength(1000);
    });

    it('rejects overlap >= chunkSize', () => {
        expect(() => chunkText('abc', { chunkSize: 10, overlap: 10 })).toThrow();
    });
});

describe('chunkDocument', () => {
    it('tags PDF chunks with their page', () => {
        const chunks = chunkDocument({
            title: 't',
            source: { type: 'pdf', filename: 't.pdf' },
            pages: [
                { page: 1, text: 'first page' },
                { page: 3, text: 'third page' },
            ],
        });
        expect(chunks).toEqual([
            { text: 'first page', page: 1 },
            { text: 'third page', page: 3 },
        ]);
    });

    it('omits pages for web documents', () => {
        const [chunk] = chunkDocument({
            title: 't',
            source: { type: 'url', url: 'https://example.com' },
            pages: [{ page: 1, text: 'hello' }],
        });
        expect(chunk?.page).toBeUndefined();
    });
});
