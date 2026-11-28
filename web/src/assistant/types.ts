// Mirrors server/src/agent/events.ts — the SSE contract between API and UI.

export interface SourceRef {
    title: string;
    source: string;
    page?: number;
    snippet: string;
}

export interface Citation {
    title: string | null;
    source: string;
    citedText: string;
}

export interface AnswerSegment {
    text: string;
    citations: Citation[];
}

export interface Usage {
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number;
}

export type AgentEvent =
    | { type: 'text'; text: string }
    | { type: 'text_done'; segments: AnswerSegment[] }
    | { type: 'tool_call'; id: string; name: string; input: unknown }
    | {
          type: 'tool_result';
          id: string;
          name: string;
          summary: string;
          isError: boolean;
          sources?: SourceRef[];
      }
    | { type: 'done'; stopReason: string; steps: number; usage: Usage; model: string }
    | { type: 'error'; message: string };

export type MessagePart =
    | { kind: 'text'; text: string; segments?: AnswerSegment[] }
    | {
          kind: 'tool';
          id: string;
          name: string;
          input: unknown;
          result?: { summary: string; isError: boolean; sources?: SourceRef[] };
      };

export interface UiMessage {
    id: string;
    role: 'user' | 'assistant';
    parts: MessagePart[];
    status: 'streaming' | 'done' | 'error';
    error?: string;
    meta?: { usage: Usage; steps: number; model: string };
}
