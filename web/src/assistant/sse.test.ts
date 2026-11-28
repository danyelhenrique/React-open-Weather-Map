import { describe, expect, it } from 'vitest';

import { readSse } from './sse';

function streamOf(...chunks: string[]) {
    const enc = new TextEncoder();
    return new ReadableStream<Uint8Array>({
        start(c) {
            chunks.forEach(chunk => c.enqueue(enc.encode(chunk)));
            c.close();
        },
    });
}

async function collect(stream: ReadableStream<Uint8Array>) {
    const out = [];
    for await (const m of readSse(stream)) out.push(m);
    return out;
}

describe('readSse', () => {
    it('parses events split across network chunks', async () => {
        const msgs = await collect(
            streamOf('event: text\nda', 'ta: {"a":1}\n\nevent: done\ndata: {}\n', '\n'),
        );
        expect(msgs).toEqual([
            { event: 'text', data: '{"a":1}' },
            { event: 'done', data: '{}' },
        ]);
    });

    it('handles CRLF and multi-line data', async () => {
        const msgs = await collect(streamOf('data: line1\r\ndata: line2\r\n\r\n'));
        expect(msgs).toEqual([{ event: 'message', data: 'line1\nline2' }]);
    });
});
