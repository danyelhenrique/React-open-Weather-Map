import path from 'node:path';

import { serve } from '@hono/node-server';

import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createEmbedder } from './rag/embeddings.js';
import { KnowledgeBase } from './rag/knowledge-base.js';

const config = loadConfig();
const embedder = createEmbedder({
    provider: config.EMBEDDINGS_PROVIDER,
    voyageApiKey: config.VOYAGE_API_KEY,
});
const knowledgeBase = await KnowledgeBase.open(embedder, path.resolve(config.DATA_DIR, 'index.json'));

const app = createApp(config, { knowledgeBase });

serve({ fetch: app.fetch, port: config.PORT }, info => {
    console.log(`API listening on http://localhost:${info.port} (embeddings: ${embedder.id})`);
});
