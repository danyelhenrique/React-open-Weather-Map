import { describe, expect, it } from 'vitest';

import { applyEvent, toHistory } from './reducer';
import type { AgentEvent, UiMessage } from './types';

const base: UiMessage = { id: 'a', role: 'assistant', status: 'streaming', parts: [] };
const run = (...events: AgentEvent[]) => events.reduce(applyEvent, base);

describe('applyEvent', () => {
    it('accumulates text deltas and replaces them with cited segments', () => {
        const msg = run(
            { type: 'text', text: 'Hot ' },
            { type: 'text', text: 'days' },
            {
                type: 'text_done',
                segments: [
                    { text: 'Hot days', citations: [{ title: 'Guide', source: 'g.pdf', citedText: 'x' }] },
                ],
            },
        );
        expect(msg.parts).toHaveLength(1);
        expect(msg.parts[0]).toMatchObject({ kind: 'text', text: 'Hot days' });
    });

    it('keeps tool calls in order and attaches their results', () => {
        const msg = run(
            { type: 'text', text: 'Checking…' },
            { type: 'text_done', segments: [{ text: 'Checking…', citations: [] }] },
            { type: 'tool_call', id: 't1', name: 'get_weather_forecast', input: { city: 'Rio' } },
            {
                type: 'tool_result',
                id: 't1',
                name: 'get_weather_forecast',
                summary: 'Rio: 30°C',
                isError: false,
            },
            { type: 'text', text: 'It is hot.' },
        );
        expect(msg.parts.map(p => p.kind)).toEqual(['text', 'tool', 'text']);
        expect(msg.parts[1]).toMatchObject({ result: { summary: 'Rio: 30°C' } });
    });

    it('marks errors and keeps them through done', () => {
        const msg = run(
            { type: 'error', message: 'boom' },
            {
                type: 'done',
                stopReason: 'refusal',
                steps: 1,
                model: 'm',
                usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0 },
            },
        );
        expect(msg).toMatchObject({ status: 'error', error: 'boom', meta: { steps: 1 } });
    });
});

describe('toHistory', () => {
    it('sends only text and drops empty turns', () => {
        const history = toHistory([
            { id: '1', role: 'user', status: 'done', parts: [{ kind: 'text', text: 'hi' }] },
            { id: '2', role: 'assistant', status: 'error', parts: [] },
        ]);
        expect(history).toEqual([{ role: 'user', content: 'hi' }]);
    });
});
