import { describe, expect, it } from 'vitest';

import { makePdf } from '../test/make-pdf.js';
import { normalizeText, parsePdf } from './pdf.js';

describe('normalizeText', () => {
    it('re-joins hyphenated words and squeezes whitespace', () => {
        expect(normalizeText('pre-\ncipitation   is\n\n\n\nhigh ')).toBe('precipitation is\n\nhigh');
    });
});

describe('parsePdf', () => {
    it('extracts text per page and reads the title from metadata', async () => {
        const pdf = await makePdf(
            [['Heat waves in Rio'], ['Page two talks about rainfall']],
            'Climate Report',
        );
        const doc = await parsePdf(pdf, 'report.pdf');
        expect(doc.title).toBe('Climate Report');
        expect(doc.source).toEqual({ type: 'pdf', filename: 'report.pdf' });
        expect(doc.pages).toHaveLength(2);
        expect(doc.pages[1]).toMatchObject({ page: 2 });
        expect(doc.pages[1]?.text).toContain('rainfall');
    });

    it('falls back to the filename when there is no title', async () => {
        const doc = await parsePdf(await makePdf([['hello']]), 'notes.pdf');
        expect(doc.title).toBe('notes');
    });

    it('rejects PDFs without text', async () => {
        await expect(parsePdf(await makePdf([[]]), 'scan.pdf')).rejects.toThrow(/No extractable text/);
    });
});
