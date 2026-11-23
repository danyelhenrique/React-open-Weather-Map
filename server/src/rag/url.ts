import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';

import { normalizeText, parsePdf } from './pdf.js';
import type { ParsedDocument } from './types.js';

const MAX_BYTES = 15 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 15_000;

export class UrlIngestError extends Error {}

/** True for loopback, private, link-local, CGNAT and other non-public ranges. */
export function isPrivateAddress(address: string): boolean {
    if (isIP(address) === 6) {
        const a = address.toLowerCase();
        if (a === '::1' || a === '::') return true;
        if (a.startsWith('::ffff:')) return isPrivateAddress(a.slice(7));
        return /^(fc|fd|fe8|fe9|fea|feb)/.test(a);
    }
    const [a, b] = address.split('.').map(Number) as [number, number];
    return (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        a >= 224
    );
}

async function assertPublicUrl(url: URL): Promise<void> {
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new UrlIngestError('Only http(s) URLs are supported');
    }
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map(r => r.address);
    if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
        throw new UrlIngestError('URL resolves to a private or local address');
    }
}

/** Fetches with SSRF guards: every redirect hop is re-validated and the body size is capped. */
async function safeFetch(input: string, fetchImpl: typeof fetch): Promise<{ url: URL; res: Response }> {
    let url = new URL(input);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        await assertPublicUrl(url);
        const res = await fetchImpl(url, {
            redirect: 'manual',
            signal: AbortSignal.timeout(TIMEOUT_MS),
            headers: { 'user-agent': 'weather-ai-rag/2.0 (+document ingestion)', accept: '*/*' },
        });
        const location = res.headers.get('location');
        if (res.status >= 300 && res.status < 400 && location) {
            url = new URL(location, url);
            continue;
        }
        if (!res.ok) throw new UrlIngestError(`Fetching the URL failed with status ${res.status}`);
        return { url, res };
    }
    throw new UrlIngestError('Too many redirects');
}

async function readCapped(res: Response): Promise<Uint8Array> {
    const declared = Number(res.headers.get('content-length') ?? 0);
    if (declared > MAX_BYTES) throw new UrlIngestError('Document is larger than 15 MB');
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > MAX_BYTES) throw new UrlIngestError('Document is larger than 15 MB');
    return buf;
}

export function parseHtml(html: string, url: string): ParsedDocument {
    const { document } = parseHTML(html);
    const article = new Readability(
        document as unknown as ConstructorParameters<typeof Readability>[0],
    ).parse();
    const text = normalizeText(article?.textContent ?? document.body?.textContent ?? '');
    if (!text) throw new UrlIngestError('No readable text found on the page');
    const title = article?.title?.trim() || document.title?.trim() || new URL(url).hostname;
    return { title, source: { type: 'url', url }, pages: [{ page: 1, text }] };
}

export async function fetchUrlDocument(
    input: string,
    fetchImpl: typeof fetch = fetch,
): Promise<ParsedDocument> {
    const { url, res } = await safeFetch(input, fetchImpl);
    const type = res.headers.get('content-type') ?? '';
    const body = await readCapped(res);

    if (type.includes('application/pdf') || url.pathname.toLowerCase().endsWith('.pdf')) {
        const doc = await parsePdf(body, decodeURIComponent(url.pathname.split('/').pop() || 'document.pdf'));
        return { ...doc, source: { type: 'url', url: url.href } };
    }
    const text = new TextDecoder().decode(body);
    if (type.includes('text/plain') || type.includes('text/markdown')) {
        return {
            title: url.pathname.split('/').pop() || url.hostname,
            source: { type: 'url', url: url.href },
            pages: [{ page: 1, text: normalizeText(text) }],
        };
    }
    return parseHtml(text, url.href);
}
