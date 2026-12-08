import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { MdDelete, MdLink, MdPictureAsPdf, MdTextSnippet, MdUploadFile } from 'react-icons/md';
import styled, { css } from 'styled-components';

import { addUrl, deleteDocument, listDocuments, uploadDocument, type DocumentMeta } from './documents';
import { ErrorNote, IconButton, Muted, Scroll } from './styles';

const Drop = styled.label<{ $over: boolean }>`
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 22px 12px;
    border: 2px dashed #cbd5e1;
    border-radius: 12px;
    background: #fff;
    text-align: center;
    font-size: 0.9rem;
    cursor: pointer;

    svg {
        width: 28px;
        height: 28px;
        color: #2563eb;
    }
    input {
        display: none;
    }
    ${({ $over }) =>
        $over &&
        css`
            border-color: #2563eb;
            background: #eff6ff;
        `}
`;

const UrlForm = styled.form`
    display: flex;
    gap: 8px;

    input {
        flex: 1;
        padding: 9px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        font:
            0.9rem 'Roboto',
            sans-serif;
    }
    button {
        padding: 0 14px;
        border: 0;
        border-radius: 10px;
        background: #2563eb;
        color: #fff !important;
        cursor: pointer;
    }
    button:disabled {
        opacity: 0.5;
    }
`;

const Item = styled.li`
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #fff;
    list-style: none;

    > svg {
        flex: none;
        width: 22px;
        height: 22px;
        color: #64748b;
    }
    div {
        flex: 1;
        min-width: 0;
    }
    strong {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 0.9rem;
    }
    small {
        color: #64748b !important;
    }
`;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const ACCEPT = '.pdf,.txt,.md,application/pdf,text/plain,text/markdown';

function iconFor(doc: DocumentMeta) {
    if (doc.source.type === 'url') return <MdLink />;
    if (doc.source.type === 'pdf') return <MdPictureAsPdf />;
    return <MdTextSnippet />;
}

export default function DocumentsView() {
    const [docs, setDocs] = useState<DocumentMeta[]>([]);
    const [pending, setPending] = useState<string[]>([]);
    const [error, setError] = useState<string>();
    const [over, setOver] = useState(false);
    const [url, setUrl] = useState('');
    const input = useRef<HTMLInputElement>(null);

    const refresh = useCallback(async () => {
        try {
            setDocs(await listDocuments());
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not load documents');
        }
    }, []);

    useEffect(() => {
        void refresh();
    }, [refresh]);

    async function track(label: string, task: () => Promise<unknown>) {
        setError(undefined);
        setPending(p => [...p, label]);
        try {
            await task();
            await refresh();
        } catch (err) {
            setError(`${label}: ${err instanceof Error ? err.message : 'failed'}`);
        } finally {
            setPending(p => p.filter(x => x !== label));
        }
    }

    function uploadAll(files: FileList | null) {
        for (const file of Array.from(files ?? [])) void track(file.name, () => uploadDocument(file));
    }

    function onDrop(e: DragEvent) {
        e.preventDefault();
        setOver(false);
        uploadAll(e.dataTransfer.files);
    }

    function onUrl(e: FormEvent) {
        e.preventDefault();
        const value = url.trim();
        if (!value) return;
        setUrl('');
        void track(value, () => addUrl(value));
    }

    return (
        <Scroll>
            <Drop
                $over={over}
                onDragOver={e => {
                    e.preventDefault();
                    setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={onDrop}
            >
                <MdUploadFile />
                <span>Drop PDFs, .txt or .md here, or click to choose</span>
                <Muted>They are chunked, embedded and indexed for the assistant.</Muted>
                <input
                    ref={input}
                    type="file"
                    accept={ACCEPT}
                    multiple
                    onChange={e => {
                        uploadAll(e.target.files);
                        if (input.current) input.current.value = '';
                    }}
                />
            </Drop>

            <UrlForm onSubmit={onUrl}>
                <input
                    type="url"
                    aria-label="Page or PDF URL"
                    placeholder="https://… (article or PDF)"
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                />
                <button type="submit" disabled={!url.trim()}>
                    Add
                </button>
            </UrlForm>

            {error && <ErrorNote role="alert">{error}</ErrorNote>}
            {pending.map(label => (
                <Muted key={label}>Indexing {label}…</Muted>
            ))}

            <ul aria-label="Documents" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {docs.length === 0 && pending.length === 0 && <Muted>No documents yet.</Muted>}
                {docs.map(doc => (
                    <Item key={doc.id}>
                        {iconFor(doc)}
                        <div>
                            <strong title={doc.title}>{doc.title}</strong>
                            <small>
                                {doc.source.type === 'url'
                                    ? new URL(doc.source.url).hostname
                                    : plural(doc.pageCount, 'page')}{' '}
                                · {plural(doc.chunkCount, 'chunk')}
                            </small>
                        </div>
                        <IconButton
                            type="button"
                            aria-label={`Remove ${doc.title}`}
                            onClick={() => void track(`Removing ${doc.title}`, () => deleteDocument(doc.id))}
                        >
                            <MdDelete />
                        </IconButton>
                    </Item>
                ))}
            </ul>
        </Scroll>
    );
}
