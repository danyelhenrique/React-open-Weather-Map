import type { AnswerSegment, Citation } from './types';

export interface NumberedCitation extends Citation {
    n: number;
}

/**
 * Turns cited segments into Markdown with `[n](#cite-n)` markers after each cited span,
 * numbering identical passages once across the whole message.
 */
export function withCitationMarkers(segmentsList: AnswerSegment[][]): {
    markdown: string[];
    citations: NumberedCitation[];
} {
    const index = new Map<string, NumberedCitation>();
    const markdown = segmentsList.map(segments =>
        segments
            .map(seg => {
                const markers = seg.citations.map(c => {
                    const key = `${c.source}\u0000${c.citedText}`;
                    let entry = index.get(key);
                    if (!entry) {
                        entry = { ...c, n: index.size + 1 };
                        index.set(key, entry);
                    }
                    return `[${entry.n}](#cite-${entry.n})`;
                });
                const unique = [...new Set(markers)];
                if (unique.length === 0) return seg.text;
                // Keep markers before trailing whitespace/newlines so Markdown blocks stay intact.
                const match = /\s*$/.exec(seg.text);
                const trail = match?.[0] ?? '';
                return `${seg.text.slice(0, seg.text.length - trail.length)} ${unique.join(' ')}${trail}`;
            })
            .join(''),
    );
    return { markdown, citations: [...index.values()] };
}

export function isUrl(source: string): boolean {
    return /^https?:\/\//.test(source);
}
