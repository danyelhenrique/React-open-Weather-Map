import styled from 'styled-components';

import { isUrl, type NumberedCitation } from './citations';

const List = styled.ol`
    margin-top: 10px;
    padding: 8px 0 0 0 !important;
    border-top: 1px solid #e2e8f0;
    list-style: none;
    font-size: 0.8rem;

    li + li {
        margin-top: 6px;
    }
    summary {
        cursor: pointer;
    }
    b {
        display: inline-block;
        min-width: 22px;
        color: #2563eb !important;
    }
    blockquote {
        margin: 4px 0 0 22px;
        padding-left: 8px;
        border-left: 3px solid #bfdbfe;
        color: #475569 !important;
        white-space: pre-wrap;
    }
    a {
        color: #2563eb !important;
    }
`;

export default function Sources({ citations }: { citations: NumberedCitation[] }) {
    if (citations.length === 0) return null;
    return (
        <List aria-label="Sources">
            {citations.map(c => (
                <li key={c.n} id={`cite-${c.n}`}>
                    <details>
                        <summary>
                            <b>[{c.n}]</b>
                            {isUrl(c.source) ? (
                                <a href={c.source} target="_blank" rel="noreferrer noopener">
                                    {c.title ?? c.source}
                                </a>
                            ) : (
                                (c.title ?? c.source)
                            )}
                        </summary>
                        <blockquote>{c.citedText.trim()}</blockquote>
                    </details>
                </li>
            ))}
        </List>
    );
}
