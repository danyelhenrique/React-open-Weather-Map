import Anthropic from '@anthropic-ai/sdk';

import type { Config } from '../config.js';

export interface AgentSettings {
    model: string;
    effort: Config['AGENT_EFFORT'];
    maxSteps: number;
}

export function agentSettings(config: Config): AgentSettings {
    return { model: config.ANTHROPIC_MODEL, effort: config.AGENT_EFFORT, maxSteps: config.AGENT_MAX_STEPS };
}

/**
 * The zero-argument client resolves credentials itself: ANTHROPIC_API_KEY, or a
 * profile created with `ant auth login`. No key is ever read or logged here.
 */
export function createAnthropicClient(): Anthropic {
    return new Anthropic({ maxRetries: 2 });
}

/**
 * Server-side refusal fallback: if the model declines (a safety classifier false positive),
 * the API re-runs the request on a fallback model it picks by refusal category.
 */
export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
