import type { SourceRef } from './tools/types.js';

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

/** Events streamed to the client over SSE, in order. */
export type AgentEvent =
    | { type: 'text'; text: string }
    /** The finished text of one model step, split into cited segments. Replaces the streamed text. */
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

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}
