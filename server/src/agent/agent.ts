import Anthropic from '@anthropic-ai/sdk';

import { FALLBACK_BETA, type AgentSettings } from './client.js';
import type { AgentEvent, AnswerSegment, ChatMessage, Usage } from './events.js';
import { SYSTEM_PROMPT } from './prompts.js';
import { toApiTool, type AgentTool, type ToolOutput } from './tools/types.js';
import { serverToolEvents } from './tools/web-search.js';

type BetaMessage = Anthropic.Beta.BetaMessage;
type BetaMessageParam = Anthropic.Beta.BetaMessageParam;

export interface RunAgentOptions {
    client: Anthropic;
    settings: AgentSettings;
    tools: AgentTool[];
    /** Extra server tools (e.g. web search) passed through to the API as-is. */
    serverTools?: Anthropic.Beta.BetaToolUnion[];
    history: ChatMessage[];
    emit: (event: AgentEvent) => void;
    signal?: AbortSignal;
}

function toSegments(message: BetaMessage): AnswerSegment[] {
    return message.content.flatMap(block => {
        if (block.type !== 'text') return [];
        const citations = (block.citations ?? []).flatMap(c => {
            if (c.type === 'search_result_location') {
                return [{ title: c.title, source: c.source, citedText: c.cited_text }];
            }
            if (c.type === 'web_search_result_location') {
                return [{ title: c.title, source: c.url, citedText: c.cited_text }];
            }
            return [];
        });
        return [{ text: block.text, citations }];
    });
}

async function runTool(
    tools: Map<string, AgentTool>,
    block: Anthropic.Beta.BetaToolUseBlock,
    signal?: AbortSignal,
): Promise<{ output: ToolOutput; isError: boolean }> {
    const tool = tools.get(block.name);
    if (!tool)
        return { output: { content: `Unknown tool: ${block.name}`, summary: 'unknown tool' }, isError: true };

    // Inputs stream eagerly, so the API does not validate them: we do, before running anything.
    const parsed = tool.schema.safeParse(block.input);
    if (!parsed.success) {
        return {
            output: {
                content: `Invalid input for ${block.name}: ${parsed.error.message}. Fix the arguments and retry.`,
                summary: 'invalid input',
            },
            isError: true,
        };
    }
    try {
        return { output: await tool.run(parsed.data, { signal }), isError: false };
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { output: { content: `Tool failed: ${message}`, summary: message }, isError: true };
    }
}

/**
 * Manual agentic loop over the Messages API: stream a step, run any requested tools
 * in parallel, feed all results back in one user turn, repeat until the model finishes.
 */
export async function runAgent({
    client,
    settings,
    tools,
    serverTools = [],
    history,
    emit,
    signal,
}: RunAgentOptions): Promise<void> {
    const toolMap = new Map(tools.map(t => [t.name, t]));
    const apiTools: Anthropic.Beta.BetaToolUnion[] = [...tools.map(toApiTool), ...serverTools];
    const messages: BetaMessageParam[] = history.map(m => ({ role: m.role, content: m.content }));
    const usage: Usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0 };
    let model = settings.model;
    let retries = 0;

    for (let step = 1; step <= settings.maxSteps; step++) {
        const stream = client.beta.messages.stream(
            {
                model: settings.model,
                max_tokens: 64000,
                system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
                tools: apiTools,
                messages,
                thinking: { type: 'adaptive' },
                output_config: { effort: settings.effort },
                betas: [FALLBACK_BETA],
                fallbacks: 'default',
            },
            { signal },
        );
        stream.on('text', text => emit({ type: 'text', text }));

        let message: BetaMessage;
        try {
            message = await stream.finalMessage();
            retries = 0;
        } catch (err) {
            // API errors are final (the SDK already retried them). A dropped connection or an
            // unparseable eagerly-streamed tool input is retried a couple of times.
            if (err instanceof Anthropic.APIError || signal?.aborted || retries++ >= 2) throw err;
            step--;
            continue;
        }

        model = message.model;
        usage.inputTokens += message.usage.input_tokens;
        usage.outputTokens += message.usage.output_tokens;
        usage.cacheReadTokens += message.usage.cache_read_input_tokens ?? 0;

        serverToolEvents(message).forEach(emit);
        const segments = toSegments(message);
        if (segments.length) emit({ type: 'text_done', segments });

        if (message.stop_reason === 'refusal') {
            emit({ type: 'error', message: 'The model declined to answer this request.' });
            emit({ type: 'done', stopReason: 'refusal', steps: step, usage, model });
            return;
        }
        if (message.stop_reason === 'pause_turn') {
            messages.push({ role: 'assistant', content: message.content });
            continue;
        }

        const calls = message.content.filter(
            (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use',
        );
        if (calls.length === 0) {
            emit({ type: 'done', stopReason: message.stop_reason ?? 'end_turn', steps: step, usage, model });
            return;
        }
        if (message.stop_reason === 'max_tokens') {
            throw new Error('A tool call was cut off by max_tokens');
        }

        messages.push({ role: 'assistant', content: message.content });
        for (const call of calls)
            emit({ type: 'tool_call', id: call.id, name: call.name, input: call.input });

        const results = await Promise.all(calls.map(call => runTool(toolMap, call, signal)));
        const toolResults: Anthropic.Beta.BetaToolResultBlockParam[] = calls.map((call, i) => {
            const { output, isError } = results[i]!;
            emit({
                type: 'tool_result',
                id: call.id,
                name: call.name,
                summary: output.summary,
                isError,
                sources: output.sources,
            });
            return { type: 'tool_result', tool_use_id: call.id, content: output.content, is_error: isError };
        });
        // All results go back in a single user message so the model keeps calling tools in parallel.
        messages.push({ role: 'user', content: toolResults });
    }

    emit({ type: 'error', message: `Stopped after ${settings.maxSteps} steps without a final answer.` });
    emit({ type: 'done', stopReason: 'max_steps', steps: settings.maxSteps, usage, model });
}
