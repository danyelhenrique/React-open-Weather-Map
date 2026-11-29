import { useMemo, type ComponentProps } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import styled from 'styled-components';

import { withCitationMarkers } from './citations';
import Sources from './Sources';
import { Bubble, ErrorNote, Typing } from './styles';
import ToolTrace from './ToolTrace';
import type { UiMessage } from './types';

const Marker = styled.a`
    display: inline-block;
    margin: 0 1px;
    padding: 0 5px;
    border-radius: 6px;
    background: #dbeafe;
    color: #1d4ed8 !important;
    font-size: 0.7rem;
    font-weight: 600;
    text-decoration: none;
    vertical-align: super;
    line-height: 1.4;
`;

function Link({ href, children, node: _node, ...rest }: ComponentProps<'a'> & { node?: unknown }) {
    if (href?.startsWith('#cite-')) return <Marker href={href}>{children}</Marker>;
    return (
        <a href={href} target="_blank" rel="noreferrer noopener" {...rest}>
            {children}
        </a>
    );
}

const markdownComponents = { a: Link };

export default function MessageView({ message }: { message: UiMessage }) {
    const { markdown, citations } = useMemo(() => {
        const texts = message.parts.filter(p => p.kind === 'text');
        return withCitationMarkers(texts.map(p => p.segments ?? [{ text: p.text, citations: [] }]));
    }, [message.parts]);

    if (message.role === 'user') {
        return (
            <Bubble $role="user">{message.parts.map(p => (p.kind === 'text' ? p.text : '')).join('')}</Bubble>
        );
    }

    let textIndex = 0;
    const blocks = message.parts.map((part, i) => {
        if (part.kind === 'tool') return <ToolTrace key={part.id} part={part} />;
        const md = markdown[textIndex++] ?? '';
        return (
            <Bubble key={i} $role="assistant">
                <Markdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                    {md}
                </Markdown>
            </Bubble>
        );
    });

    const waiting = message.status === 'streaming' && message.parts.at(-1)?.kind !== 'text';
    return (
        <>
            {blocks}
            {waiting && (
                <Bubble $role="assistant">
                    <Typing aria-label="Thinking">
                        <i />
                        <i />
                        <i />
                    </Typing>
                </Bubble>
            )}
            {(citations.length > 0 || message.error) && (
                <Bubble $role="assistant">
                    {message.error && <ErrorNote role="alert">{message.error}</ErrorNote>}
                    <Sources citations={citations} />
                </Bubble>
            )}
        </>
    );
}
