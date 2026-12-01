import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

import type { AgentTool, ToolResultContent } from '../agent/tools/types.js';

/** MCP has no search_result block, so passages are rendered as text with their source. */
function toText(content: ToolResultContent): string {
    if (typeof content === 'string') return content;
    return content
        .map(block => {
            if (block.type === 'text') return block.text;
            if (block.type === 'search_result') {
                const body = block.content.map(c => c.text).join('\n');
                return `## ${block.title}\nSource: ${block.source}\n\n${body}`;
            }
            return '';
        })
        .filter(Boolean)
        .join('\n\n---\n\n');
}

/**
 * Exposes the agent's tools over the Model Context Protocol, so Claude Desktop, Claude Code
 * or any MCP client can use the same forecast and knowledge-base tools.
 */
export function createMcpServer(tools: AgentTool[]): McpServer {
    const server = new McpServer({ name: 'weather-ai', version: '2.0.0' });
    for (const tool of tools) {
        server.registerTool(
            tool.name,
            {
                description: tool.description,
                inputSchema: tool.schema.shape,
                annotations: { readOnlyHint: true, openWorldHint: tool.name === 'get_weather_forecast' },
            },
            async (args: unknown): Promise<CallToolResult> => {
                const input = tool.schema.safeParse(args ?? {});
                if (!input.success)
                    return { isError: true, content: [{ type: 'text', text: input.error.message }] };
                try {
                    const output = await tool.run(input.data, {});
                    return { content: [{ type: 'text', text: toText(output.content) }] };
                } catch (err) {
                    const message = err instanceof Error ? err.message : String(err);
                    return { isError: true, content: [{ type: 'text', text: message }] };
                }
            },
        );
    }
    return server;
}
