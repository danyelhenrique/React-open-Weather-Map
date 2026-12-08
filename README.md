# Weather AI — forecast dashboard with a RAG agent

A weather dashboard I first built in 2019 (Create React App, class-era patterns), rebuilt in 2026 as a
full-stack TypeScript app with an AI assistant. The assistant, **Nimbus**, answers questions by combining
live forecasts with the PDFs and web pages you give it, and cites the exact passages it used.

> 🇧🇷 **Resumo:** dashboard de clima reescrito com React 19 + Vite + TypeScript e um backend Hono com
> pipeline de RAG (PDF/URL → chunks → embeddings + BM25 → fusão RRF) e um agente Claude com tools,
> citações nativas, streaming via SSE, servidor MCP, avaliação de retrieval, testes e CI.

## Screenshots

> The forecast and the assistant's answer in these screenshots are sample data for demonstration. The
> documents tab and the cited passages come from the real index (the sample corpus plus a PDF).

**Nimbus answering with live tool calls and cited sources**

![Assistant answering a question with a forecast tool call, a document search and numbered citations](docs/screenshots/assistant-chat.jpg)

**Documents tab: drag-and-drop PDFs or add a URL**

![Documents tab listing indexed PDFs and guides](docs/screenshots/assistant-documents.jpg)

**Weather dashboard**

![Weather dashboard with current conditions and a 5-day forecast](docs/screenshots/dashboard.jpg)

**Mobile**

<p>
  <img src="docs/screenshots/mobile.jpg" alt="Dashboard on a phone" width="260" />
  <img src="docs/screenshots/mobile-assistant.jpg" alt="Assistant on a phone" width="260" />
</p>

## What it shows

| Area              | What is implemented                                                                                                                                                                                                                                             |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **RAG ingestion** | PDF text extraction per page (`unpdf`/pdf.js), web pages via Mozilla Readability, remote PDFs, `.txt`/`.md` uploads. Recursive chunking on paragraph → line → sentence → word boundaries with overlap, kept inside a page so citations point at the right page. |
| **Embeddings**    | Pluggable: local multilingual `e5-small` through transformers.js/ONNX (no API key, PT ⇄ EN retrieval), Voyage AI, or a deterministic hashing embedder for tests.                                                                                                |
| **Retrieval**     | Hybrid search: exact cosine vector search + Okapi BM25, merged with Reciprocal Rank Fusion. Contextual chunk headers (document title embedded with each chunk). Per-document filters.                                                                           |
| **Agent**         | Manual agentic loop on the Claude Messages API: streaming, adaptive thinking, parallel tool calls, Zod-validated tool inputs, prompt caching, server-side refusal fallback, step limit.                                                                         |
| **Citations**     | The search tool returns `search_result` content blocks, so Claude's answers carry structured citations (source, page, quoted text) instead of parsed `[1]` markers.                                                                                             |
| **Tools**         | `get_weather_forecast` (OpenWeather via a cached proxy), `search_documents`, `list_documents`, optional Anthropic `web_search`.                                                                                                                                 |
| **MCP**           | The same tools exposed as a Model Context Protocol server for Claude Desktop / Claude Code.                                                                                                                                                                     |
| **Evals**         | Retrieval eval with golden questions: recall@1, recall@5 and MRR for hybrid vs vector vs keyword.                                                                                                                                                               |
| **Engineering**   | Strict TypeScript, ESLint 9 + Prettier, 82 Vitest tests, GitHub Actions, multi-stage Docker image, SSRF protection on URL ingestion, API keys only on the server.                                                                                               |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[React 19 dashboard] --> Chat[Nimbus chat panel]
        UI --> Docs[Documents tab]
    end

    Chat -- "POST /api/chat (SSE)" --> Agent
    Docs -- "upload PDF / URL" --> Ingest
    UI -- "/api/weather" --> Weather

    subgraph Server [Hono API]
        Agent[Agent loop] -->|tool| Weather[Weather proxy + TTL cache]
        Agent -->|tool| Search[Hybrid retriever]
        Ingest[Parse → chunk → embed] --> Store[(Vector store + BM25)]
        Search --> Store
        MCP[MCP stdio server] --> Weather
        MCP --> Search
    end

    Agent <-->|Messages API, streaming| Claude[(Claude)]
    Weather --> OWM[(OpenWeather)]
```

A question flows like this:

1. The panel posts the conversation to `/api/chat` and reads the Server-Sent Events stream.
2. The agent streams a step from Claude. If Claude asks for tools, they run in parallel, their inputs
   validated with the same Zod schemas that generated the tool definitions.
3. `search_documents` embeds the query, ranks chunks with vector search and BM25, fuses the rankings and
   returns the top passages as `search_result` blocks.
4. Claude writes the answer citing those passages. The UI shows tool calls as they happen, then numbered
   citations linked to the quoted text.

## Retrieval eval

`npm run eval -w server` indexes the corpus in [server/evals/corpus](server/evals/corpus) and runs the
15 questions in [server/evals/questions.json](server/evals/questions.json) (English and Portuguese). A hit
is a chunk from the expected document that contains the expected phrase.

| Embedder                      | Mode           | recall@1 | recall@5 | MRR   |
| ----------------------------- | -------------- | -------- | -------- | ----- |
| multilingual-e5-small (local) | hybrid         | 93.3%    | 100%     | 0.967 |
|                               | vector         | 93.3%    | 100%     | 0.967 |
|                               | keyword (BM25) | 93.3%    | 93.3%    | 0.933 |

BM25 alone misses the paraphrased question (“sunburned on a cloudy day”), which semantic search
recovers. The corpus is small, so these numbers are a regression guard, not a benchmark; CI runs the same
eval with the offline embedder.

## Running it

Requirements: Node 22+ (24 recommended).

```bash
cp .env.example .env     # add OPENWEATHER_API_KEY
ant auth login           # or set ANTHROPIC_API_KEY in .env
npm install
npm run dev              # API on :8787, web on :5173
```

The first document upload downloads the local embedding model (~120 MB, cached afterwards). Set
`EMBEDDINGS_PROVIDER=voyage` and `VOYAGE_API_KEY` to use hosted embeddings instead.

| Variable              | Default           | Purpose                                   |
| --------------------- | ----------------- | ----------------------------------------- |
| `OPENWEATHER_API_KEY` | —                 | Forecasts (free tier works)               |
| `ANTHROPIC_API_KEY`   | —                 | Claude; not needed after `ant auth login` |
| `ANTHROPIC_MODEL`     | `claude-opus-5-5` | Model for the agent                       |
| `AGENT_EFFORT`        | `medium`          | `low` … `max`                             |
| `EMBEDDINGS_PROVIDER` | `local`           | `local`, `voyage` or `hashing`            |
| `ENABLE_WEB_SEARCH`   | `false`           | Adds Anthropic's web search tool          |
| `DATA_DIR`            | `./data`          | Where the index is stored                 |

### Docker

```bash
docker compose up --build   # http://localhost:8787
```

One container serves the API and the built frontend; the index lives in the `rag-data` volume.

### MCP server

```json
{
  "mcpServers": {
    "weather-ai": {
      "command": "npm",
      "args": ["run", "mcp", "-w", "server", "--silent"],
      "cwd": "/path/to/React-open-Weather-Map"
    }
  }
}
```

### Scripts

| Command                                                       | What it does                                                   |
| ------------------------------------------------------------- | -------------------------------------------------------------- |
| `npm run dev`                                                 | API and web with reload                                        |
| `npm test`                                                    | All Vitest suites (no network, no API calls)                   |
| `npm run lint` / `npm run typecheck` / `npm run format:check` | Static checks                                                  |
| `npm run build`                                               | Production build of both workspaces                            |
| `npm run eval -w server`                                      | Retrieval eval                                                 |
| `npm run seed -w server`                                      | Index the sample corpus so the assistant has something to read |

## API

| Method   | Path                                 |                                                   |
| -------- | ------------------------------------ | ------------------------------------------------- |
| `GET`    | `/api/weather?city=` or `?lat=&lon=` | Current conditions + 5-day forecast               |
| `POST`   | `/api/chat`                          | `{ messages }` → SSE stream of agent events       |
| `GET`    | `/api/documents`                     | Indexed documents                                 |
| `POST`   | `/api/documents`                     | Multipart `file` (PDF, txt, md)                   |
| `POST`   | `/api/documents/url`                 | `{ url }` web page or PDF                         |
| `DELETE` | `/api/documents/:id`                 | Remove a document                                 |
| `GET`    | `/api/search?q=&mode=`               | Inspect retrieval (`hybrid`, `vector`, `keyword`) |

## Project layout

```
web/                    React 19 + Vite + styled-components
  src/assistant/        chat panel, SSE reader, citations, documents tab
  src/components/       weather dashboard
server/                 Hono API (Node)
  src/rag/              pdf, url, chunker, embeddings, vector store, bm25, knowledge base
  src/agent/            agent loop, prompts, tools
  src/mcp/              MCP server
  src/routes/           HTTP endpoints
  evals/                retrieval eval corpus, questions and runner
```

## Design notes

- **Why a manual loop instead of a framework.** The loop is ~150 lines and every step is visible:
  streaming, validation, parallel tools, stop reasons. It is easy to test with a scripted client, which
  is what [agent.test.ts](server/src/agent/agent.test.ts) does.
- **Why hybrid search.** Embeddings handle paraphrase and cross-language questions; BM25 handles exact
  names, numbers and jargon. RRF merges them by rank, so the two score scales never need calibrating.
- **Why a JSON vector store.** Exact search over a few thousand chunks takes milliseconds and keeps the
  project dependency-free. The store records which embedder built it, so switching models never mixes
  vector spaces. For a larger corpus, the `VectorStore` class is the piece to swap for pgvector.
- **Security.** API keys live only on the server. URL ingestion re-validates every redirect against
  private, loopback and link-local ranges (SSRF), with size and time limits. The system prompt tells
  the model to treat tool output and document text as data, not instructions.

## History

The original 2019 version is in the git history before `chore: remove leaked API keys…`. That commit
also removed OpenWeather keys that had been committed in 2019.
