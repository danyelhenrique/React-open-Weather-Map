import type { AgentEvent, UiMessage } from './types';

/** Applies one streamed agent event to the assistant message being built. */
export function applyEvent(msg: UiMessage, event: AgentEvent): UiMessage {
    const parts = [...msg.parts];
    const last = parts.at(-1);
    switch (event.type) {
        case 'text':
            if (last?.kind === 'text' && !last.segments)
                parts[parts.length - 1] = { ...last, text: last.text + event.text };
            else parts.push({ kind: 'text', text: event.text });
            return { ...msg, parts };
        case 'text_done': {
            const text = event.segments.map(s => s.text).join('');
            if (last?.kind === 'text' && !last.segments)
                parts[parts.length - 1] = { kind: 'text', text, segments: event.segments };
            else parts.push({ kind: 'text', text, segments: event.segments });
            return { ...msg, parts };
        }
        case 'tool_call':
            parts.push({ kind: 'tool', id: event.id, name: event.name, input: event.input });
            return { ...msg, parts };
        case 'tool_result':
            return {
                ...msg,
                parts: parts.map(p =>
                    p.kind === 'tool' && p.id === event.id
                        ? {
                              ...p,
                              result: {
                                  summary: event.summary,
                                  isError: event.isError,
                                  sources: event.sources,
                              },
                          }
                        : p,
                ),
            };
        case 'error':
            return { ...msg, status: 'error', error: event.message };
        case 'done':
            return {
                ...msg,
                status: msg.status === 'error' ? 'error' : 'done',
                meta: { usage: event.usage, steps: event.steps, model: event.model },
            };
    }
}

/** Flattens the UI transcript into the plain-text history the API expects. */
export function toHistory(messages: UiMessage[]): { role: 'user' | 'assistant'; content: string }[] {
    return messages
        .map(m => ({
            role: m.role,
            content: m.parts
                .filter(p => p.kind === 'text')
                .map(p => p.text)
                .join('\n')
                .trim(),
        }))
        .filter(m => m.content.length > 0);
}
