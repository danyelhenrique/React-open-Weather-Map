import { z } from 'zod';

const EnvSchema = z.object({
    PORT: z.coerce.number().int().positive().default(8787),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    OPENWEATHER_API_KEY: z.string().optional(),
    DATA_DIR: z.string().default('./data'),
    /** Built frontend to serve (production). Unset in development, where Vite serves it. */
    STATIC_DIR: z.string().optional(),
    EMBEDDINGS_PROVIDER: z.enum(['local', 'voyage', 'hashing']).default('local'),
    VOYAGE_API_KEY: z.string().optional(),
    ANTHROPIC_MODEL: z.string().default('claude-opus-5-5'),
    AGENT_EFFORT: z.enum(['low', 'medium', 'high', 'xhigh', 'max']).default('medium'),
    ENABLE_WEB_SEARCH: z
        .enum(['true', 'false'])
        .default('false')
        .transform(v => v === 'true'),
    /** Chat requests per minute per IP. */
    CHAT_RATE_LIMIT: z.coerce.number().int().positive().default(15),
    AGENT_MAX_STEPS: z.coerce.number().int().min(1).max(20).default(8),
});

export type Config = z.infer<typeof EnvSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
    const parsed = EnvSchema.safeParse(env);
    if (!parsed.success) {
        throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
    }
    return parsed.data;
}
