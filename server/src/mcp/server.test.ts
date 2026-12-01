import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';

import { listDocumentsTool, searchDocumentsTool } from '../agent/tools/knowledge.js';
import { HashingEmbedder } from '../rag/embeddings.js';
import { KnowledgeBase } from '../rag/knowledge-base.js';
import { createMcpServer } from './server.js';

describe('MCP server', () => {
    it('lists tools and returns search passages as text', async () => {
        const kb = await KnowledgeBase.open(new HashingEmbedder());
        await kb.ingest({
            title: 'UV guide',
            source: { type: 'pdf', filename: 'uv.pdf' },
            pages: [{ page: 4, text: 'A UV index above 8 means very high risk; use SPF 50 sunscreen.' }],
        });
        const server = createMcpServer([searchDocumentsTool(kb), listDocumentsTool(kb)]);
        const client = new Client({ name: 'test', version: '1.0.0' });
        const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
        await Promise.all([server.connect(serverSide), client.connect(clientSide)]);

        const { tools } = await client.listTools();
        expect(tools.map(t => t.name).sort()).toEqual(['list_documents', 'search_documents']);

        const result = await client.callTool({
            name: 'search_documents',
            arguments: { query: 'UV index sunscreen' },
        });
        const text = (result.content as { type: string; text: string }[])[0]?.text ?? '';
        expect(text).toContain('UV guide (p. 4)');
        expect(text).toContain('Source: uv.pdf#page=4');

        const bad = await client.callTool({ name: 'search_documents', arguments: { query: '' } });
        expect(bad.isError).toBe(true);
        await client.close();
    });
});
