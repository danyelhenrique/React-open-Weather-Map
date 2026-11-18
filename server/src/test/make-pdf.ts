import { PDFDocument, StandardFonts } from 'pdf-lib';

/** Builds a small text PDF in memory for tests: one array entry per page, one string per line. */
export async function makePdf(pages: string[][], title?: string): Promise<Uint8Array> {
    const doc = await PDFDocument.create();
    if (title) doc.setTitle(title);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (const lines of pages) {
        const page = doc.addPage([595, 842]);
        lines.forEach((line, i) => page.drawText(line, { x: 50, y: 780 - i * 18, size: 12, font }));
    }
    return doc.save();
}
