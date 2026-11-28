import { useCallback, useRef, useState } from 'react';

import { applyEvent, toHistory } from './reducer';
import { readSse } from './sse';
import type { AgentEvent, UiMessage } from './types';

const uid = () => crypto.randomUUID();

export function useChat() {
    const [messages, setMessages] = useState<UiMessage[]>([]);
    const [busy, setBusy] = useState(false);
    const controller = useRef<AbortController | null>(null);

    const send = useCallback(
        async (text: string) => {
            const content = text.trim();
            if (!content || busy) return;

            const user: UiMessage = {
                id: uid(),
                role: 'user',
                status: 'done',
                parts: [{ kind: 'text', text: content }],
            };
            const assistantId = uid();
            const history = toHistory([...messages, user]);
            setMessages(prev => [
                ...prev,
                user,
                { id: assistantId, role: 'assistant', status: 'streaming', parts: [] },
            ]);
            setBusy(true);

            const update = (fn: (m: UiMessage) => UiMessage) =>
                setMessages(prev => prev.map(m => (m.id === assistantId ? fn(m) : m)));

            controller.current = new AbortController();
            try {
                const res = await fetch('/api/chat', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ messages: history }),
                    signal: controller.current.signal,
                });
                if (!res.ok || !res.body) {
                    const body = (await res.json().catch(() => ({}))) as { error?: string };
                    throw new Error(body.error ?? `Request failed (${res.status})`);
                }
                for await (const { data } of readSse(res.body)) {
                    const event = JSON.parse(data) as AgentEvent;
                    update(m => applyEvent(m, event));
                }
                update(m => (m.status === 'streaming' ? { ...m, status: 'done' } : m));
            } catch (err) {
                const aborted = controller.current?.signal.aborted;
                update(m => ({
                    ...m,
                    status: aborted ? 'done' : 'error',
                    error: aborted ? undefined : err instanceof Error ? err.message : 'Connection lost',
                }));
            } finally {
                setBusy(false);
                controller.current = null;
            }
        },
        [busy, messages],
    );

    const stop = useCallback(() => controller.current?.abort(), []);
    const reset = useCallback(() => {
        controller.current?.abort();
        setMessages([]);
    }, []);

    return { messages, busy, send, stop, reset };
}
