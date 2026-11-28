import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';

import MessageView from './MessageView';
import { Composer, Muted, Scroll, Suggestions } from './styles';
import type { useChat } from './useChat';

const SUGGESTIONS = [
    'Vai chover no Rio de Janeiro nos próximos dias?',
    'Compare the weather in Lisbon and São Paulo this week',
    'What do my documents say about staying safe during a heat wave?',
];

export default function ChatView({ chat }: { chat: ReturnType<typeof useChat> }) {
    const [draft, setDraft] = useState('');
    const bottom = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, [chat.messages]);

    function submit(e?: FormEvent) {
        e?.preventDefault();
        void chat.send(draft);
        setDraft('');
    }

    function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === 'Enter' && !e.shiftKey) submit(e);
    }

    return (
        <>
            <Scroll aria-live="polite">
                {chat.messages.length === 0 && (
                    <>
                        <Muted>
                            Ask about the forecast or about the PDFs and pages you added in the Documents tab.
                            Answers cite their sources.
                        </Muted>
                        <Suggestions>
                            {SUGGESTIONS.map(s => (
                                <button key={s} type="button" onClick={() => void chat.send(s)}>
                                    {s}
                                </button>
                            ))}
                        </Suggestions>
                    </>
                )}
                {chat.messages.map(m => (
                    <MessageView key={m.id} message={m} />
                ))}
                <div ref={bottom} />
            </Scroll>
            <Composer onSubmit={submit}>
                <textarea
                    aria-label="Message"
                    placeholder="Ask Nimbus…"
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    onKeyDown={onKeyDown}
                    rows={1}
                />
                {chat.busy ? (
                    <button type="button" onClick={chat.stop}>
                        Stop
                    </button>
                ) : (
                    <button type="submit" disabled={!draft.trim()}>
                        Send
                    </button>
                )}
            </Composer>
        </>
    );
}
