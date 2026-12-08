import styled, { css, keyframes } from 'styled-components';

const slideIn = keyframes`
    from { transform: translateX(100%); }
    to { transform: translateX(0); }
`;

const pulse = keyframes`
    0%, 100% { opacity: 0.3; }
    50% { opacity: 1; }
`;

export const Launcher = styled.button`
    position: fixed;
    right: 24px;
    bottom: 24px;
    z-index: 1000;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 18px;
    border: 0;
    border-radius: 999px;
    background: #111827;
    color: #fff !important;
    font:
        500 0.95rem 'Roboto',
        sans-serif;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
    cursor: pointer;

    svg {
        width: 20px;
        height: 20px;
    }
    &:hover {
        background: #1f2937;
    }
    &:focus-visible {
        outline: 3px solid #60a5fa;
    }
`;

export const Drawer = styled.aside`
    position: fixed;
    inset: 0 0 0 auto;
    z-index: 1001;
    width: min(460px, 100vw);
    display: flex;
    flex-direction: column;
    background: #f8fafc;
    box-shadow: -10px 0 40px rgba(0, 0, 0, 0.3);
    animation: ${slideIn} 0.25s ease-out;

    &[hidden] {
        display: none;
    }

    * {
        color: #0f172a;
    }
    @media (prefers-reduced-motion: reduce) {
        animation: none;
    }
`;

export const Header = styled.header`
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 14px 16px;
    border-bottom: 1px solid #e2e8f0;

    h2 {
        flex: 1;
        font-size: 1.05rem;
    }
`;

export const IconButton = styled.button`
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    cursor: pointer;

    svg {
        width: 18px;
        height: 18px;
    }
    &:hover {
        background: #e2e8f0;
    }
`;

export const Tabs = styled.div`
    display: flex;
    gap: 4px;
    padding: 8px 16px 0;
    border-bottom: 1px solid #e2e8f0;
`;

export const Tab = styled.button<{ $active: boolean }>`
    padding: 8px 12px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    font:
        500 0.9rem 'Roboto',
        sans-serif;
    cursor: pointer;
    ${({ $active }) =>
        $active &&
        css`
            border-bottom-color: #2563eb;
            * {
                color: #2563eb;
            }
        `}
`;

export const Scroll = styled.div`
    flex: 1;
    overflow-y: auto;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
`;

export const Bubble = styled.div<{ $role: 'user' | 'assistant' }>`
    max-width: 92%;
    padding: 10px 14px;
    border-radius: 14px;
    line-height: 1.5;
    font-size: 0.93rem;
    word-wrap: break-word;

    ${({ $role }) =>
        $role === 'user'
            ? css`
                  align-self: flex-end;
                  background: #2563eb;
                  * {
                      color: #fff !important;
                  }
              `
            : css`
                  align-self: flex-start;
                  background: #fff;
                  border: 1px solid #e2e8f0;
              `}

    p + p,
    ul,
    ol,
    ul + p,
    ol + p {
        margin-top: 8px;
    }
    ul,
    ol {
        padding-left: 20px;
    }
    table {
        border-collapse: collapse;
        margin-top: 8px;
        font-size: 0.85rem;
    }
    td,
    th {
        border: 1px solid #e2e8f0;
        padding: 4px 8px;
    }
`;

export const Typing = styled.span`
    display: inline-flex;
    gap: 4px;

    i {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #94a3b8;
        animation: ${pulse} 1.2s infinite;
    }
    i:nth-child(2) {
        animation-delay: 0.2s;
    }
    i:nth-child(3) {
        animation-delay: 0.4s;
    }
`;

export const ErrorNote = styled.p`
    margin-top: 6px;
    font-size: 0.85rem;
    color: #b91c1c !important;
`;

export const Composer = styled.form`
    display: flex;
    gap: 8px;
    padding: 12px 16px 16px;
    border-top: 1px solid #e2e8f0;

    textarea {
        flex: 1;
        resize: none;
        min-height: 44px;
        max-height: 140px;
        padding: 11px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        font:
            0.93rem 'Roboto',
            sans-serif;
        background: #fff;
    }
    textarea:focus {
        outline: 2px solid #93c5fd;
    }
    button {
        padding: 0 16px;
        border: 0;
        border-radius: 10px;
        background: #2563eb;
        color: #fff !important;
        font-weight: 500;
        cursor: pointer;
    }
    button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
`;

export const Suggestions = styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 8px;

    button {
        text-align: left;
        padding: 10px 12px;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        background: #fff;
        font:
            0.9rem 'Roboto',
            sans-serif;
        cursor: pointer;
    }
    button:hover {
        border-color: #93c5fd;
    }
`;

export const Muted = styled.p`
    font-size: 0.85rem;
    color: #64748b !important;
`;
