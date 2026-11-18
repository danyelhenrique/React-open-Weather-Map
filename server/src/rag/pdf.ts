import { extractText, getDocumentProxy, getMeta } from 'unpdf';

import type { ParsedDocument } from './types.js';

/** Collapses the whitespace noise pdf.js leaves behind while keeping paragraph breaks. */
export function normalizeText(text: string): string {
    return text
        .replace(/\r\n?/g, '\n')
        .replace(/(\w)-\n(\w)/g, '$1$2') // re-join words hyphenated across lines
        .replace(/[ \t\f\v]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

export async function parsePdf(data: Uint8Array, filename: string): Promise<ParsedDocument> {
    const pdf = await getDocumentProxy(data);
    try {
        const [{ text }, meta] = await Promise.all([
            extractText(pdf, { mergePages: false }),
            getMeta(pdf).catch(() => null),
        ]);
        const pages = text
            .map((pageText, i) => ({ page: i + 1, text: normalizeText(pageText) }))
            .filter(p => p.text.length > 0);

        if (pages.length === 0) {
            throw new Error(
                'No extractable text found — the PDF may be scanned images (OCR not supported yet)',
            );
        }

        const metaTitle = typeof meta?.info.Title === 'string' ? meta.info.Title.trim() : '';
        return {
            title: metaTitle || filename.replace(/\.pdf$/i, ''),
            source: { type: 'pdf', filename },
            pages,
        };
    } finally {
        await pdf.loadingTask.destroy();
    }
}
