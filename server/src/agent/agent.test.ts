import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { runAgent } from './agent.js';
import type { AgentEvent } from './events.js';
import { defineTool } from './tools/types.js';

type Msg = Anthropic.Beta.BetaMessage;
type Params = Anthropic.Beta.MessageCreateParams;

const usage = { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 80 } as Msg['usage'];

function message(content: unknown[], stop_reason: Msg['stop_reason']): Msg {
    return {
        id: 'm',
        type: 'message',
        role: 'assistant',
        model: 'claude-opus-5-5',
        content,
        stop_reason,
        usage,
    } as Msg;
}

/** Fake client: each stream() call replays the next scripted message and records its params. */
function fakeClient(script: Msg[]) {
    const calls: Params[] = [];
    const stream = vi.fn((params: Params) => {
        calls.push(structuredClone(params));
        const msg = script.shift();
        if (!msg) throw new Error('script exhausted');
        const listeners: ((t: string) => void)[] = [];
        return {
            on: (_event: 'text', cb: (t: string) => void) => listeners.push(cb),
            finalMessage: async () => {
                for (const b of msg.content) if (b.type === 'text') listeners.forEach(l => l(b.text));
                return msg;
            },
        };
    });
    return { client: { beta: { messages: { stream } } } as unknown as Anthropic, calls };
}

const forecast = defineTool({
    name: 'get_weather_forecast',
    description: 'forecast',
    schema: z.object({ city: z.string().min(1) }),
    run: async ({ city }) => ({ content: `{"city":"${city}","temp":31}`, summary: `${city}: 31°C` }),
});

const settings = { model: 'claude-opus-5-5', effort: 'medium' as const, maxSteps: 4 };

async function run(
    script: Msg[],
    history = [{ role: 'user' as const, content: 'Weather in Rio and Lisbon?' }],
) {
    const { client, calls } = fakeClient(script);
    const events: AgentEvent[] = [];
    await runAgent({ client, settings, tools: [forecast], history, emit: e => events.push(e) });
    return { events, calls };
}

describe('runAgent', () => {
    it('runs parallel tool calls and returns all results in one user turn', async () => {
        const { events, calls } = await run([
            message(
                [
                    { type: 'tool_use', id: 't1', name: 'get_weather_forecast', input: { city: 'Rio' } },
                    { type: 'tool_use', id: 't2', name: 'get_weather_forecast', input: { city: 'Lisbon' } },
                ],
                'tool_use',
            ),
            message([{ type: 'text', text: 'Rio is hotter.', citations: null }], 'end_turn'),
        ]);

        const second = calls[1]!;
        const lastTurn = second.messages.at(-1)!;
        expect(lastTurn.role).toBe('user');
        expect(lastTurn.content).toHaveLength(2);
        expect(lastTurn.content).toMatchObject([
            { type: 'tool_result', tool_use_id: 't1', is_error: false },
            { type: 'tool_result', tool_use_id: 't2', is_error: false },
        ]);

        expect(events.map(e => e.type)).toEqual([
            'tool_call',
            'tool_call',
            'tool_result',
            'tool_result',
            'text',
            'text_done',
            'done',
        ]);
        expect(events.at(-1)).toMatchObject({
            type: 'done',
            steps: 2,
            usage: { inputTokens: 200, outputTokens: 40, cacheReadTokens: 160 },
        });
    });

    it('sends the cached system prompt, adaptive thinking, effort and refusal fallback', async () => {
        const { calls } = await run([message([{ type: 'text', text: 'ok', citations: null }], 'end_turn')]);
        expect(calls[0]).toMatchObject({
            model: 'claude-opus-5-5',
            thinking: { type: 'adaptive' },
            output_config: { effort: 'medium' },
            fallbacks: 'default',
            betas: ['server-side-fallback-2026-07-01'],
            system: [{ cache_control: { type: 'ephemeral' } }],
        });
        expect(calls[0]!.tools?.[0]).toMatchObject({
            name: 'get_weather_forecast',
            eager_input_streaming: true,
        });
    });

    it('rejects invalid tool input without running the tool', async () => {
        const { calls, events } = await run([
            message(
                [{ type: 'tool_use', id: 't1', name: 'get_weather_forecast', input: { city: '' } }],
                'tool_use',
            ),
            message([{ type: 'text', text: 'Which city?', citations: null }], 'end_turn'),
        ]);
        expect(calls[1]!.messages.at(-1)!.content).toMatchObject([{ is_error: true }]);
        expect(events.find(e => e.type === 'tool_result')).toMatchObject({
            isError: true,
            summary: 'invalid input',
        });
    });

    it('turns search_result citations into answer segments', async () => {
        const { events } = await run([
            message(
                [
                    {
                        type: 'text',
                        text: 'Drink water.',
                        citations: [
                            {
                                type: 'search_result_location',
                                source: 'heat.pdf#page=2',
                                title: 'Heat guide (p. 2)',
                                cited_text: 'Drink water often',
                                search_result_index: 0,
                                start_block_index: 0,
                                end_block_index: 1,
                            },
                        ],
                    },
                ],
                'end_turn',
            ),
        ]);
        expect(events.find(e => e.type === 'text_done')).toEqual({
            type: 'text_done',
            segments: [
                {
                    text: 'Drink water.',
                    citations: [
                        {
                            title: 'Heat guide (p. 2)',
                            source: 'heat.pdf#page=2',
                            citedText: 'Drink water often',
                        },
                    ],
                },
            ],
        });
    });

    it('reports refusals and stops', async () => {
        const { events } = await run([message([], 'refusal')]);
        expect(events.map(e => e.type)).toEqual(['error', 'done']);
        expect(events.at(-1)).toMatchObject({ stopReason: 'refusal' });
    });

    it('stops at the step limit', async () => {
        const loop = () =>
            message(
                [{ type: 'tool_use', id: 't', name: 'get_weather_forecast', input: { city: 'Rio' } }],
                'tool_use',
            );
        const { events } = await run([loop(), loop(), loop(), loop()]);
        expect(events.at(-1)).toMatchObject({ type: 'done', stopReason: 'max_steps', steps: 4 });
    });
});
