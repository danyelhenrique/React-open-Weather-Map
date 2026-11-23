import { describe, expect, it, vi } from 'vitest';

import { fetchUrlDocument, isPrivateAddress, parseHtml } from './url.js';

describe('isPrivateAddress', () => {
    it.each([
        '127.0.0.1',
        '10.1.2.3',
        '172.16.0.1',
        '192.168.1.1',
        '169.254.169.254',
        '::1',
        'fd00::1',
        '::ffff:127.0.0.1',
    ])('blocks %s', ip => expect(isPrivateAddress(ip)).toBe(true));
    it.each(['8.8.8.8', '151.101.1.69', '2606:4700::1111'])('allows %s', ip =>
        expect(isPrivateAddress(ip)).toBe(false),
    );
});

describe('parseHtml', () => {
    it('extracts the main article text and title', () => {
        const html = `<html><head><title>Rain Guide</title></head><body>
            <nav>Home | About</nav>
            <article><h1>Rain Guide</h1>
            <p>${'Heavy rain can cause flash floods in low-lying neighbourhoods. '.repeat(10)}</p>
            <p>${'Keep drains clear and follow civil defence alerts. '.repeat(10)}</p></article>
        </body></html>`;
        const doc = parseHtml(html, 'https://example.org/rain');
        expect(doc.title).toBe('Rain Guide');
        expect(doc.pages[0]?.text).toContain('flash floods');
        expect(doc.source).toEqual({ type: 'url', url: 'https://example.org/rain' });
    });
});

describe('fetchUrlDocument', () => {
    it('rejects non-http schemes and private hosts', async () => {
        await expect(fetchUrlDocument('file:///etc/passwd')).rejects.toThrow(/http/);
        await expect(fetchUrlDocument('http://127.0.0.1:8787/api/health')).rejects.toThrow(/private/);
    });

    it('re-validates redirect targets', async () => {
        const fetchImpl = vi
            .fn()
            .mockResolvedValue(
                new Response(null, { status: 302, headers: { location: 'http://10.0.0.1/' } }),
            );
        await expect(fetchUrlDocument('http://8.8.8.8/', fetchImpl)).rejects.toThrow(/private/);
    });

    it('reads plain text responses', async () => {
        const fetchImpl = vi
            .fn()
            .mockResolvedValue(
                new Response('Monsoon season starts in June.', { headers: { 'content-type': 'text/plain' } }),
            );
        const doc = await fetchUrlDocument('http://8.8.8.8/notes.txt', fetchImpl);
        expect(doc.title).toBe('notes.txt');
        expect(doc.pages[0]?.text).toBe('Monsoon season starts in June.');
    });
});
