import { MdCheckCircle, MdDescription, MdError, MdTravelExplore, MdWbSunny } from 'react-icons/md';
import styled, { keyframes } from 'styled-components';

import type { MessagePart } from './types';

const spin = keyframes`to { transform: rotate(360deg); }`;

const Chip = styled.details`
    align-self: flex-start;
    max-width: 92%;
    font-size: 0.8rem;
    border: 1px dashed #cbd5e1;
    border-radius: 10px;
    background: #f1f5f9;

    summary {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        cursor: pointer;
        list-style: none;
    }
    summary::-webkit-details-marker {
        display: none;
    }
    svg {
        flex: none;
        width: 16px;
        height: 16px;
    }
    .ok {
        color: #16a34a;
    }
    .err {
        color: #dc2626;
    }
    pre {
        margin: 0 10px 8px;
        padding: 8px;
        border-radius: 6px;
        background: #e2e8f0;
        white-space: pre-wrap;
        font-size: 0.75rem;
    }
`;

const Spinner = styled.span`
    width: 12px;
    height: 12px;
    border: 2px solid #94a3b8;
    border-top-color: transparent;
    border-radius: 50%;
    animation: ${spin} 0.8s linear infinite;
`;

const LABELS: Record<string, { label: string; Icon: typeof MdWbSunny }> = {
    get_weather_forecast: { label: 'Forecast', Icon: MdWbSunny },
    search_documents: { label: 'Searched documents', Icon: MdDescription },
    list_documents: { label: 'Listed documents', Icon: MdDescription },
    web_search: { label: 'Web search', Icon: MdTravelExplore },
};

type ToolPart = Extract<MessagePart, { kind: 'tool' }>;

function describeInput(input: unknown): string {
    if (input && typeof input === 'object') {
        const { city, query } = input as { city?: string; query?: string };
        if (city) return city;
        if (query) return `“${query}”`;
    }
    return '';
}

export default function ToolTrace({ part }: { part: ToolPart }) {
    const { label, Icon } = LABELS[part.name] ?? { label: part.name, Icon: MdTravelExplore };
    const status = !part.result ? (
        <Spinner aria-label="Running" />
    ) : part.result.isError ? (
        <MdError className="err" aria-label="Failed" />
    ) : (
        <MdCheckCircle className="ok" aria-label="Done" />
    );

    return (
        <Chip>
            <summary>
                <Icon />
                <span>
                    {label} {describeInput(part.input)}
                    {part.result && <> · {part.result.summary}</>}
                </span>
                {status}
            </summary>
            <pre>{JSON.stringify(part.input, null, 2)}</pre>
        </Chip>
    );
}
