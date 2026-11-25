import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';

export type ToolResultContent = Exclude<Anthropic.Beta.BetaToolResultBlockParam['content'], undefined>;

/** A document passage the agent looked at — surfaced in the UI as a source. */
export interface SourceRef {
    title: string;
    source: string;
    page?: number;
    snippet: string;
}

export interface ToolOutput {
    content: ToolResultContent;
    /** One-line human summary for the tool trace in the UI. */
    summary: string;
    sources?: SourceRef[];
}

export interface ToolContext {
    signal?: AbortSignal;
}

export interface AgentTool<S extends z.ZodObject = z.ZodObject> {
    name: string;
    description: string;
    schema: S;
    run(input: z.infer<S>, ctx: ToolContext): Promise<ToolOutput>;
}

export function defineTool<S extends z.ZodObject>(tool: AgentTool<S>): AgentTool<S> {
    return tool;
}

/** Converts a tool to the API definition. Inputs stream eagerly; we validate them with Zod ourselves. */
export function toApiTool(tool: AgentTool): Anthropic.Beta.BetaTool {
    const { $schema: _ignored, ...schema } = z.toJSONSchema(tool.schema) as Record<string, unknown>;
    return {
        name: tool.name,
        description: tool.description,
        input_schema: schema as Anthropic.Beta.BetaTool.InputSchema,
        eager_input_streaming: true,
    };
}
