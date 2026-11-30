import type Anthropic from '@anthropic-ai/sdk';

import type { AgentEvent } from '../events.js';

/** Anthropic-hosted web search: runs on Anthropic's side, results come back with citations. */
export function webSearchTool(maxUses = 3): Anthropic.Beta.BetaWebSearchTool20260318 {
    return { type: 'web_search_20260318', name: 'web_search', max_uses: maxUses };
}

/** Server tools run inside the API call; surface them in the same trace as client tools. */
export function serverToolEvents(message: Anthropic.Beta.BetaMessage): AgentEvent[] {
    const events: AgentEvent[] = [];
    for (const block of message.content) {
        if (block.type === 'server_tool_use') {
            events.push({ type: 'tool_call', id: block.id, name: block.name, input: block.input });
        } else if (block.type === 'web_search_tool_result') {
            const ok = Array.isArray(block.content);
            const results = Array.isArray(block.content) ? block.content : [];
            events.push({
                type: 'tool_result',
                id: block.tool_use_id,
                name: 'web_search',
                isError: !ok,
                summary: ok ? `${results.length} web results` : 'web search failed',
                sources: results.map(r => ({ title: r.title, source: r.url, snippet: r.page_age ?? '' })),
            });
        }
    }
    return events;
}
