import { describe, expect, it } from 'vitest';

import { withCitationMarkers } from './citations';

describe('withCitationMarkers', () => {
    const cite = (source: string, citedText: string) => ({ title: source, source, citedText });

    it('appends numbered markers and deduplicates passages', () => {
        const { markdown, citations } = withCitationMarkers([
            [
                { text: 'Drink water.', citations: [cite('heat.pdf#page=1', 'Drink water often')] },
                { text: ' Avoid noon sun.\n\n', citations: [cite('heat.pdf#page=1', 'Drink water often')] },
                { text: 'Floods are risky.', citations: [cite('https://x.org', 'Never drive')] },
            ],
        ]);
        expect(markdown[0]).toBe(
            'Drink water. [1](#cite-1) Avoid noon sun. [1](#cite-1)\n\nFloods are risky. [2](#cite-2)',
        );
        expect(citations.map(c => c.n)).toEqual([1, 2]);
    });

    it('leaves uncited text untouched', () => {
        expect(withCitationMarkers([[{ text: 'Hello', citations: [] }]]).markdown).toEqual(['Hello']);
    });
});
