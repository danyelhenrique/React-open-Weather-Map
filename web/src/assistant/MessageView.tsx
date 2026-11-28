import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { Bubble, ErrorNote, Typing } from './styles';
import type { UiMessage } from './types';

export default function MessageView({ message }: { message: UiMessage }) {
    const texts = message.parts.filter(p => p.kind === 'text');
    const empty = texts.length === 0;

    return (
        <Bubble $role={message.role}>
            {texts.map((part, i) => (
                <Markdown key={i} remarkPlugins={[remarkGfm]}>
                    {part.text}
                </Markdown>
            ))}
            {message.status === 'streaming' && empty && (
                <Typing aria-label="Thinking">
                    <i />
                    <i />
                    <i />
                </Typing>
            )}
            {message.error && <ErrorNote role="alert">{message.error}</ErrorNote>}
        </Bubble>
    );
}
