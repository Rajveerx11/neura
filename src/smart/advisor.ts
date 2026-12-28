// Neura host adapter for the vendored SmartModelRouter core. Advisory only:
// it never selects a model, submits a task or grants an approval by itself.
import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { levels } from './contract.ts';
import { recommend, type Request, type State } from './router.ts';

export type Level = State['level'];
export type SmartState = State;
export type SmartCandidate = { id: string; level: Level; contextWindow?: number; image?: boolean };
export type SmartResult = ReturnType<typeof recommend>;

const PROVIDER = 'openai-codex';
const MODEL_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;
const MAX_PROFILE_BYTES = 64 * 1024;
// Room for Neura's instructions, tool schemas and the reply on top of the task itself.
const RESERVED_TOKENS = 16_384;

// Provisional task profiles copied from SmartModelRouter src/live.ts. Exact IDs only;
// a level is never inferred from a model name. They are not provider entitlements.
const BUILT_IN_PROFILES: Record<string, Level> = {
  'gpt-6-luna': 'routine', 'gpt-6.1-sol': 'standard', 'gpt-6.2-sol': 'standard', 'gpt-6.3-astra': 'complex',
};

const profileFile = z.strictObject({
  version: z.literal(1),
  models: z.record(z.string().regex(MODEL_ID), z.enum(levels)).refine(models => Object.keys(models).length <= 256),
});

/**
 * Trusted local profiles. `NEURA_HOME/smart-profiles.json`, when present, replaces the
 * built-in table so the owner can match the IDs their catalog really lists.
 */
export async function loadSmartProfiles(home: string): Promise<{ profiles: Map<string, Level>; source: 'built-in' | 'file' }> {
  const file = path.join(home, 'smart-profiles.json');
  let raw: string;
  try {
    // Owner configuration, read like Neura's other trusted files: no links, regular file only.
    const handle = await fs.open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const stat = await handle.stat();
      if (!stat.isFile()) throw new Error('smart-profiles.json must be a regular file; Smart stays off.');
      if (stat.size > MAX_PROFILE_BYTES) throw new Error('smart-profiles.json is larger than 64 KiB; Smart stays off.');
      raw = await handle.readFile('utf8');
    } finally { await handle.close(); }
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return { profiles: new Map(Object.entries(BUILT_IN_PROFILES)), source: 'built-in' };
    throw error instanceof Error && error.message.startsWith('smart-profiles') ? error : new Error('smart-profiles.json could not be read; Smart stays off.');
  }
  let parsed: z.infer<typeof profileFile>;
  try { parsed = profileFile.parse(JSON.parse(raw)); }
  catch { throw new Error('smart-profiles.json is invalid. Use {"version":1,"models":{"MODEL_ID":"routine|standard|complex|extended"}}; Smart stays off.'); }
  return { profiles: new Map(Object.entries(parsed.models)), source: 'file' };
}

/** Catalog entries with a reviewed profile. Unprofiled models stay out of Smart's choices. */
export function profiledCandidates(models: readonly { id: string; contextWindow?: number; image?: boolean }[], profiles: ReadonlyMap<string, Level>): SmartCandidate[] {
  return models.flatMap(model => {
    const level = profiles.get(model.id);
    return level && MODEL_ID.test(model.id) ? [{ id: model.id, level, contextWindow: model.contextWindow, image: model.image }] : [];
  });
}

/** The answer to the inclusion prompt. Returns the confirmed IDs, or undefined to cancel. */
export function includedIds(candidates: readonly SmartCandidate[], answer: string): Set<string> | undefined {
  const ids = candidates.map(candidate => candidate.id);
  const trimmed = answer.trim();
  if (!trimmed) return undefined;
  const selected = trimmed === 'included' ? ids : trimmed.split(/[ ,]+/);
  if (!selected.length || !selected.every(id => ids.includes(id))) return undefined;
  return new Set(selected);
}

// Short text that points back at the chat ("make it shorter", "go ahead", "do the same for X").
const REFERS_BACK = /\b(?:it|them|same|again|above|previous|earlier|instead|continue|proceed|go ahead|retry)\b|\b(?:this|that|these|those)\b(?!\s*(?::|week\b|month\b|year\b))/i;

/** Only a task that depends on the chat may inherit the earlier task's level and risk. */
export function refersToEarlierTask(text: string): boolean {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length > 0 && words.length <= 12 && !text.includes('\n') && REFERS_BACK.test(text);
}

export type AdviseInput = {
  candidates: readonly SmartCandidate[];
  included: ReadonlySet<string>;
  active?: string;
  text: string;
  historyTokens: number;
  image: boolean;
  fileWrite: boolean;
  previous?: SmartState;
};

/** One offline routing decision. No network, credentials, prompt logging or model call. */
export function advise(input: AdviseInput): SmartResult {
  const key = (id: string) => `${PROVIDER}/${id}`;
  const active = input.active && MODEL_ID.test(input.active) ? key(input.active) : undefined;
  const request: Request = {
    version: 1, requestId: randomUUID(), harness: 'neura', active, allowedProviders: [PROVIDER],
    models: input.candidates.map(candidate => {
      const confirmed = input.included.has(candidate.id);
      return {
        key: key(candidate.id), level: candidate.level, allowed: true, connection: 'subscription',
        billing: confirmed ? 'included' : 'unknown', access: confirmed ? 'available' : 'unknown',
        // Switching starts a new chat, so only the current model must also hold the existing history.
        contextTokens: candidate.contextWindow === undefined || candidate.id === input.active ? candidate.contextWindow
          : candidate.contextWindow + Math.max(0, Math.ceil(input.historyTokens)),
        image: candidate.image, tools: true,
        // Neura has no web search tool. File writes exist only through Work/YOLO tools.
        webSearch: false, fileWrite: input.fileWrite,
      };
    }),
    task: {
      text: input.text,
      contextTokens: Math.max(1, Math.ceil(input.historyTokens)) + Buffer.byteLength(input.text) + RESERVED_TOKENS,
      image: input.image, previous: input.previous,
    },
  };
  return recommend(request);
}

export const modelIdOf = (key: string) => key.slice(key.indexOf('/') + 1);
