import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';

import { chatRoutes } from './chat.js';

const settings = { model: 'claude-opus-5-5', effort: 'medium' as const, maxSteps: 3 };

function clientReplying(text: string) {
    const msg = {
        model: 'claude-opus-5-5',
        content: [{ type: 'text', text, citations: null }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 1, output_tokens: 1 },
    };
    return {
        beta: {
            messages: {
                stream: () => ({ on: () => undefined, finalMessage: async () => msg }),
            },
        },
    } as unknown as Anthropic;
}

describe('POST /api/chat', () => {
    it('validates the conversation', async () => {
        const app = chatRoutes({ client: clientReplying('x'), settings, tools: [] });
        const res = await app.request('/', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ messages: [{ role: 'assistant', content: 'hi' }] }),
        });
        expect(res.status).toBe(400);
    });

    it('streams agent events as SSE', async () => {
        const app = chatRoutes({ client: clientReplying('Sunny all week.'), settings, tools: [] });
        const res = await app.request('/', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ messages: [{ role: 'user', content: 'Weather?' }] }),
        });
        expect(res.headers.get('content-type')).toContain('text/event-stream');
        const body = await res.text();
        expect(body).toContain('event: text_done');
        expect(body).toContain('Sunny all week.');
        expect(body).toContain('event: done');
    });
});
