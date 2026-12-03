import type Anthropic from '@anthropic-ai/sdk';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { z } from 'zod';

import { runAgent } from '../agent/agent.js';
import type { AgentSettings } from '../agent/client.js';
import type { AgentEvent } from '../agent/events.js';
import type { AgentTool } from '../agent/tools/types.js';

const ChatBody = z.object({
    messages: z
        .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(8000) }))
        .min(1)
        .max(40)
        .refine(m => m.at(-1)?.role === 'user', 'The last message must come from the user'),
});

export interface ChatDeps {
    client: Anthropic;
    settings: AgentSettings;
    tools: AgentTool[];
    serverTools?: Anthropic.Beta.BetaToolUnion[];
}

export function chatRoutes(deps: ChatDeps) {
    return new Hono().post('/', async c => {
        const body = ChatBody.safeParse(await c.req.json().catch(() => null));
        if (!body.success) return c.json({ error: body.error.issues[0]?.message ?? 'Invalid body' }, 400);

        return streamSSE(c, async stream => {
            const controller = new AbortController();
            stream.onAbort(() => controller.abort());
            // emit() is synchronous; chain the writes so they stay ordered and are all
            // flushed before the stream closes.
            let writes = Promise.resolve();
            const send = (event: AgentEvent) => {
                writes = writes.then(() =>
                    stream.writeSSE({ event: event.type, data: JSON.stringify(event) }),
                );
            };
            try {
                await runAgent({
                    ...deps,
                    history: body.data.messages,
                    emit: send,
                    signal: controller.signal,
                });
            } catch (err) {
                if (controller.signal.aborted) return;
                console.error('[chat]', err);
                send({ type: 'error', message: describeError(err) });
            } finally {
                await writes.catch(() => undefined);
            }
        });
    });
}

function describeError(err: unknown): string {
    const status = (err as { status?: number }).status;
    if (status === 401 || status === 403)
        return 'The AI service rejected our credentials. Check the server setup.';
    if (status === 429) return 'Too many requests right now. Please try again in a moment.';
    if (status && status >= 500) return 'The AI service is temporarily unavailable.';
    return 'Something went wrong while answering. Please try again.';
}
