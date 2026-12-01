import path from 'node:path';

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import { listDocumentsTool, searchDocumentsTool } from '../agent/tools/knowledge.js';
import { weatherTool } from '../agent/tools/weather.js';
import { loadConfig } from '../config.js';
import { createEmbedder } from '../rag/embeddings.js';
import { KnowledgeBase } from '../rag/knowledge-base.js';
import { createWeatherService } from '../weather/service.js';
import { createMcpServer } from './server.js';

// stdout carries the protocol; everything else must go to stderr.
console.log = console.error;

const config = loadConfig();
const kb = await KnowledgeBase.open(
    createEmbedder({ provider: config.EMBEDDINGS_PROVIDER, voyageApiKey: config.VOYAGE_API_KEY }),
    path.resolve(config.DATA_DIR, 'index.json'),
);
const server = createMcpServer([
    weatherTool(createWeatherService(config.OPENWEATHER_API_KEY)),
    searchDocumentsTool(kb),
    listDocumentsTool(kb),
]);
await server.connect(new StdioServerTransport());
console.error('weather-ai MCP server ready on stdio');
