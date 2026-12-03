import { types as utilTypes } from "node:util";
import { randomUUID } from "node:crypto";
import { addAbortListener } from "node:events";
import { Check } from "typebox/value";
import type { TSchema } from "typebox";
import { redactSensitiveText } from "../agent/neura/redaction.ts";

/**
 * Neura's own agent loop. It talks to a model through the AI SDK provider contract (specification v4)
 * and depends on no agent framework. Only the fields this loop reads are typed here.
 */
export type TurnModel = {
  doGenerate(options: { prompt: any[]; tools?: any[]; toolChoice?: { type: "auto" }; abortSignal?: AbortSignal }): PromiseLike<{
    content: any[];
    finishReason?: { unified?: string };
    usage?: { inputTokens?: { total?: number }; outputTokens?: { total?: number } };
  }>;
};

export type ToolResult = {
  content: Array<{ type: "text"; text: string } | { type: "image"; mimeType: string; data: string }>;
  terminate?: boolean;
  /** Learner-facing text, shown even when the model also wrote a preamble. Never sent to the model. */
  display?: string;
  /** Context that should never be printed as a fallback answer. */
  modelOnly?: true;
  /** The tool completed with a failure result that the model should still receive. */
  failed?: true;
};

export type ToolDefinition = {
  name: string;
  description: string;
  parameters: Record<string, any>;
  execute: (input: any, context: { signal?: AbortSignal }) => Promise<ToolResult>;
};

/** `detail` (what the call targets) and `reason` (why it failed) are redacted, display-only text. Never sent to the model. */
export type ToolEvent = { toolName: string; phase: "requested" | "started" | "returned" | "failed" | "blocked" | "cancelled"; detail?: string; reason?: string };
/** `contextTokens`: the last request's input plus output, i.e. the conversation size the next request starts from. */
export type TurnUsage = { inputTokens: number; outputTokens: number; contextTokens?: number };
export type TurnLimit = "step-limit" | "output-limit";

export type RunTurnOptions = {
  model: TurnModel;
  messages: any[];
  instructions: string;
  tools: ToolDefinition[];
  signal?: AbortSignal;
  /** Live session/mode-generation fence; revocation never grants new authority. */
  current?: () => boolean;
  onText?: (text: string) => void;
  /** Provider-exposed summary text only; never signatures, encrypted content or inferred thoughts. */
  onReasoning?: (summary: string) => void;
  /** Synchronous, payload-free sink. Thenables are rejected without permitting hidden effects. */
  onToolEvent?: (event: ToolEvent, invocationId?: string) => void;
  /** Require an assistant answer when a tool does not provide explicit user-facing output. */
  hideToolText?: boolean;
  maxSteps?: number;
  requestTimeoutMs?: number;
};

export const DEFAULT_TURN_STEPS = 8;
// ponytail: a step adds at least two messages, so 60 keeps one turn inside MAX_SESSION_MESSAGES. Retune from real runs.
export const WORK_TURN_STEPS = 60;
const MODEL_REQUEST_TIMEOUT_MS = 120_000;
const MAX_STEP_TOOL_CALLS = 32;

async function generateStep(model: TurnModel, request: Omit<Parameters<TurnModel["doGenerate"]>[0], "abortSignal">, timeoutMs: number, signal?: AbortSignal) {
  const deadline = new AbortController();
  const requestSignal = signal ? AbortSignal.any([signal, deadline.signal]) : deadline.signal;
  requestSignal.throwIfAborted();
  const timeout = setTimeout(() => deadline.abort(new Error('Model request timed out.')), timeoutMs);
  let listener: ReturnType<typeof addAbortListener> | undefined;
  try {
    const aborted = new Promise<never>((_, reject) => {
      listener = addAbortListener(requestSignal, () => reject(requestSignal.reason));
    });
    const response = Promise.resolve().then(() => {
      requestSignal.throwIfAborted();
      return model.doGenerate({ ...request, abortSignal: requestSignal });
    });
    return await Promise.race([aborted, response]);
  } catch (error) {
    requestSignal.throwIfAborted();
    throw error;
  } finally {
    clearTimeout(timeout);
    listener?.[Symbol.dispose]();
  }
}

function closedSchema(schema: any): any {
  if (!schema || typeof schema !== "object") return schema;
  const result = { ...schema };
  if (schema.type === "object" && schema.additionalProperties === undefined) result.additionalProperties = false;
  for (const key of ["properties", "patternProperties", "$defs", "definitions"]) {
    if (schema[key]) result[key] = Object.fromEntries(Object.entries(schema[key]).map(([name, child]) => [name, closedSchema(child)]));
  }
  for (const key of ["items", "additionalProperties", "not", "if", "then", "else", "contains"]) {
    if (schema[key] !== undefined) result[key] = Array.isArray(schema[key]) ? schema[key].map(closedSchema) : closedSchema(schema[key]);
  }
  for (const key of ["anyOf", "allOf", "oneOf", "prefixItems"]) {
    if (schema[key]) result[key] = schema[key].map(closedSchema);
  }
  return result;
}

const feedback = (text: string): ToolResult => ({ content: [{ type: "text", text }] });

const DETAIL_LIMIT = 300;
const oneLine = (text: string) => redactSensitiveText(text.replace(/\s+/g, " ").trim(), DETAIL_LIMIT);
/** What a call targets, e.g. `git log -5 (in C:\repo)`. ponytail: common field names only; add per-tool summaries if a tool's row stays blank. */
function toolDetail(input: unknown): string | undefined {
  if (!input || typeof input !== "object") return undefined;
  const fields = input as Record<string, unknown>;
  const main = ["command", "path", "pattern", "name", "query", "id", "from"].map(key => fields[key]).find(value => typeof value === "string" && value.trim());
  const cwd = typeof fields.cwd === "string" && fields.cwd.trim() ? ` (in ${fields.cwd.trim()})` : "";
  return main || cwd ? oneLine(`${main ?? ""}${cwd}`) : undefined;
}
/** Why a call failed: exit code or timeout plus the last stderr line, else the tool's own feedback. */
function failureReason(result: ToolResult): string | undefined {
  const text = result.content.find(part => part.type === "text")?.text;
  if (!text) return undefined;
  let report: unknown;
  try { report = JSON.parse(text); } catch { return oneLine(text); }
  if (!report || typeof report !== "object") return oneLine(text);
  const { exitCode, timedOut, stderr, stdout } = report as Record<string, unknown>;
  if (exitCode === undefined && timedOut === undefined) return oneLine(text);
  const last = [stderr, stdout].map(stream => typeof stream === "string" ? stream.trim().split(/\r?\n/).at(-1) : "").find(Boolean);
  return oneLine(`${timedOut ? "timed out" : `exit ${exitCode}`}${last ? `: ${last}` : ""}`);
}

/** Observe synchronously without assimilating arbitrary thenables or leaking rejected promises. */
function observe(callback: () => unknown): void {
  const observed = callback();
  if (observed && (typeof observed === "object" || typeof observed === "function") && "then" in observed) {
    if (utilTypes.isPromise(observed)) void Promise.prototype.then.call(observed, () => undefined, () => undefined);
    throw new Error("Observers must be synchronous");
  }
}

function validToolResult(result: ToolResult): boolean {
  return !!result && Array.isArray(result.content) && Array.from(result.content).every(part => part && (
    part.type === "text" ? typeof part.text === "string" : part.type === "image" && typeof part.mimeType === "string" && typeof part.data === "string"
  )) && (result.terminate === undefined || typeof result.terminate === "boolean") && (result.display === undefined || typeof result.display === "string")
    && (result.modelOnly === undefined || result.modelOnly === true) && (result.failed === undefined || result.failed === true);
}

/** A tool's own refusal. Its message reaches the model; any other thrown error stays generic. */
export class ToolFeedbackError extends Error {}

/** One invocation owns its queue and authority; never persist or reuse this object. */
export function createTurnTools(definitions: ToolDefinition[], signal?: AbortSignal, onToolEvent?: (event: ToolEvent, invocationId?: string) => void, current: () => boolean = () => true) {
  let queue = Promise.resolve();
  let terminated = false;
  let closed = false;
  let reportingFailed = false;
  let actionFailed = false;
  const report = (event: ToolEvent, invocationId?: string): boolean => {
    actionFailed ||= event.phase === "failed" || event.phase === "blocked" || event.phase === "cancelled";
    try {
      observe(() => onToolEvent?.(event, invocationId));
      return true;
    }
    catch { reportingFailed = true; terminated = true; closed = true; return false; }
  };
  const results: ToolResult[] = [];
  const tools: Record<string, { execute: (input: unknown, context?: unknown) => Promise<ToolResult> }> = Object.create(null);
  /** Function-tool declarations sent to the model, with every object schema closed. */
  const declarations: { type: "function"; name: string; description: string; inputSchema: Record<string, unknown> }[] = [];
  for (const definition of definitions) {
    if (!/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(definition.name) || Object.hasOwn(tools, definition.name)) {
      throw new Error("Invalid or duplicate tool name");
    }
    const schema: Record<string, unknown> = closedSchema(JSON.parse(JSON.stringify(definition.parameters)));
    const validate = (input: unknown) => Check(schema as TSchema, input);
    declarations.push({ type: "function", name: definition.name, description: definition.description, inputSchema: schema });
    tools[definition.name] = {
      execute: (input) => {
        const invocationId = randomUUID(); // Runtime-owned identity; never a model-provided payload.
        report({ toolName: definition.name, phase: "requested" }, invocationId);
        const pending = queue.then(async () => {
          const detail = toolDetail(input);
          const emit = (phase: ToolEvent["phase"], reason?: string) =>
            report({ toolName: definition.name, phase, ...(detail ? { detail } : {}), ...(reason ? { reason } : {}) }, invocationId);
          if (signal?.aborted) { emit("cancelled"); signal.throwIfAborted(); }
          if (closed || terminated || !current()) { emit("blocked", "Turn closed."); return feedback("Turn closed; no further actions allowed."); }
          // The effect boundary validates every input itself; nothing upstream is trusted to have done it.
          if (!validate(input)) {
            emit("blocked", "Invalid tool input.");
            const blocked = feedback("Invalid tool input; action rejected.");
            results.push(blocked);
            return blocked;
          }
          if (!emit("started")) {
            const blocked = feedback("Tool not run: status output was unavailable.");
            results.push(blocked);
            return blocked;
          }
          // Observers can revoke authority or mutate direct-call input. Recheck at the actual effect boundary.
          if (closed || terminated || !current() || !validate(input)) { emit("blocked", "Turn closed or input changed."); return feedback("Turn closed or input changed; action rejected."); }
          let result: ToolResult;
          let failed = false;
          try {
            signal?.throwIfAborted();
            result = await definition.execute(input, { signal });
          } catch (error) {
            if (signal?.aborted) { emit("cancelled"); signal.throwIfAborted(); }
            failed = true;
            result = feedback(error instanceof ToolFeedbackError ? error.message : "Tool callback rejected or failed. Check current state before retrying.");
          }
          if (!validToolResult(result)) {
            closed = true; terminated = true;
            emit("failed");
            throw new Error("Invalid tool result. Inspect current state before retrying.");
          }
          // Record effect/termination state before any fallible post-action notification.
          if (result.terminate) terminated = true;
          results.push(result);
          if (failed || result.failed) emit("failed", failureReason(result));
          else emit("returned");
          return result;
        });
        queue = pending.then(() => undefined, () => undefined);
        return pending;
      },
    };
  }
  return { tools, declarations, results, report, actionFailed: () => actionFailed, reportingFailed: () => reportingFailed, isTerminated: () => terminated, close: () => { closed = true; } };
}

/** Provider options travel with a history part. The retired framework's private namespace is dropped. */
function partOptions(part: any): { providerOptions?: Record<string, unknown> } {
  const { mastra: _legacy, ...options } = (part?.providerOptions ?? part?.providerMetadata ?? {}) as Record<string, unknown>;
  return Object.keys(options).length ? { providerOptions: options } : {};
}

function imageFile(part: any) {
  const image = String(part.image);
  const inline = /^data:([^;,]+)?(?:;[^,]*)?,(.*)$/s.exec(image);
  const data = inline ? { type: "data", data: inline[2] } : /^https?:\/\//i.test(image) ? { type: "url", url: new URL(image) } : { type: "data", data: image };
  return { type: "file", mediaType: part.mediaType ?? inline?.[1] ?? "image/*", data, ...partOptions(part) };
}

function replayOutput(toolName: string, output: any) {
  if (toolName !== 'learn_progress' || output?.type !== 'content' || !Array.isArray(output.value)) return output;
  return { ...output, value: output.value.map((item: any) => {
    if (item?.type !== 'text' || typeof item.text !== 'string') return item;
    try {
      const result = JSON.parse(item.text);
      if (!result?.currentLesson || !Object.hasOwn(result.currentLesson, 'visual')) return item;
      return { ...item, text: JSON.stringify({ ...result, currentLesson: replayInput('learn_lesson', result.currentLesson) }) };
    } catch { return item; }
  }) };
}

/** Saved history keeps images as plain `media` parts; the provider contract wants `file` parts. */
function toolOutput(part: any) {
  // Sessions saved before 2026-11-14 hold the model-facing output under the retired framework's namespace.
  const output = replayOutput(part.toolName, part.providerOptions?.mastra?.modelOutput ?? part.output);
  if (output?.type !== "content" || !Array.isArray(output.value)) return output;
  return { type: "content", value: output.value.map((item: any) => item?.type === "media"
    ? { type: "file", mediaType: item.mediaType, data: { type: "data", data: item.data } } : item) };
}

export const VISUAL_TOOL = 'publish_visual';
function replayInput(toolName: string, input: unknown): unknown {
  // Local visual programs remain ephemeral even when the tool is unavailable, rejected or resumed.
  if (toolName === VISUAL_TOOL) return {};
  if (toolName === 'learn_lesson') {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
    const { visual: _visual, ...rest } = input as Record<string, unknown>;
    return rest;
  }
  return input;
}

/** Neura history (the shape `src/session.ts` validates) to a provider prompt. Never mutates history. */
export function modelPrompt(instructions: string, messages: any[]): any[] {
  const parts = (content: any): any[] => typeof content === "string" ? [{ type: "text", text: content }] : content;
  return [{ role: "system", content: instructions }, ...messages.map((message) => ({
    role: message.role,
    content: parts(message.content).map((part: any) => {
      if (part.type === "image") return imageFile(part);
      if (part.type === "tool-call") return { type: "tool-call", toolCallId: part.toolCallId, toolName: part.toolName, input: replayInput(part.toolName, part.input), ...partOptions(part) };
      if (part.type === "tool-result") return { type: "tool-result", toolCallId: part.toolCallId, toolName: part.toolName, output: toolOutput(part), ...partOptions(part) };
      return { type: part.type, text: part.text, ...partOptions(part) };
    }),
  }))];
}

const count = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const answerText = (parts: { type: string; text?: string; providerMetadata?: { openai?: { phase?: string } } }[]) =>
  parts.filter(part => part.type === "text" && part.providerMetadata?.openai?.phase !== "commentary").map(part => part.text).join("");

export async function runTurn({ model, messages, instructions, tools, signal, current = () => true, onText, onReasoning, onToolEvent, hideToolText, maxSteps = DEFAULT_TURN_STEPS, requestTimeoutMs = MODEL_REQUEST_TIMEOUT_MS }: RunTurnOptions): Promise<{ text: string; messages: any[]; stopReason: "finished" | TurnLimit; actionFailed: boolean; usage?: TurnUsage }> {
  signal?.throwIfAborted();
  if (!Number.isSafeInteger(maxSteps) || maxSteps < 1) throw new Error("Invalid turn step limit");
  if (!Number.isInteger(requestTimeoutMs) || requestTimeoutMs < 1 || requestTimeoutMs > MODEL_REQUEST_TIMEOUT_MS) throw new Error("Invalid model request timeout");
  const checkCurrent = () => {
    signal?.throwIfAborted();
    if (!current()) throw new Error("Turn authority changed; result discarded. Inspect current state before retrying.");
  };
  checkCurrent();
  const turn = createTurnTools(tools, signal, onToolEvent, current);
  const history: any[] = [];
  let answer = "";
  let reasoningFailed = false;
  let stopReason: "finished" | TurnLimit = "finished";
  // Missing provider counts make the total unknown; zero is a valid reported count.
  let usage: TurnUsage | undefined = { inputTokens: 0, outputTokens: 0 };
  const showReasoning = (text: string) => {
    checkCurrent();
    const summary = text.slice(0, 32000).trim();
    if (!summary) return;
    try {
      observe(() => onReasoning?.(summary));
    } catch { reasoningFailed = true; turn.close(); }
  };
  const showText = (text: string) => {
    checkCurrent();
    try { observe(() => onText?.(text)); }
    catch { turn.close(); throw new Error("Text display failed. Some actions may already have completed; inspect current state before retrying."); }
  };
  try {
    for (let step = 0; step < maxSteps; step++) {
      checkCurrent();
      // ponytail: one request per step, no automatic retry. A retry policy belongs here when it is added.
      const reply = await generateStep(model, {
        prompt: modelPrompt(instructions, [...messages, ...history]), tools: turn.declarations, toolChoice: { type: "auto" },
      }, requestTimeoutMs, signal);
      checkCurrent();
      // Validate the whole batch before dispatch: an ignored malformed sibling must not leave partial effects/history.
      if (!reply || !Array.isArray(reply.content)) throw new Error("Invalid model response; action batch rejected.");
      const reason = reply.finishReason?.unified;
      if (reason === "error" || reason === "content-filter") throw new Error("Model did not complete; action batch rejected.");
      const input = reply.usage?.inputTokens?.total, output = reply.usage?.outputTokens?.total;
      usage = usage && count(input) && count(output) ? { inputTokens: usage.inputTokens + input, outputTokens: usage.outputTokens + output, contextTokens: input + output } : undefined;
      // Truncated output can preserve text only. Its action batch is never dispatched.
      if (reason === "length") {
        const parts = reply.content.filter(part => part?.type === "text");
        if (parts.some(part => typeof part.text !== "string")) throw new Error("Invalid text in truncated model response.");
        answer = answerText(parts);
        if (answer) history.push({ role: "assistant", content: [{ type: "text", text: answer }] });
        stopReason = "output-limit"; break;
      }
      const ids = new Set<string>();
      for (const part of reply.content) {
        // Pinned providers emit URL/document citations as metadata; they carry no local action authority.
        if (part && typeof part === "object" && part.type === "source" && typeof part.id === "string" && (
          (part.sourceType === "url" && typeof part.url === "string") ||
          (part.sourceType === "document" && typeof part.mediaType === "string" && typeof part.title === "string")
        )) continue;
        if (!part || typeof part !== "object" || !["text", "reasoning", "tool-call"].includes(part.type) ||
            (part.type === "tool-call" && (typeof part.toolCallId !== "string" || !part.toolCallId || typeof part.toolName !== "string" || !part.toolName || (part.providerExecuted !== undefined && part.providerExecuted !== false) || ids.has(part.toolCallId))) ||
            (["text", "reasoning"].includes(part.type) && typeof part.text !== "string")) {
          throw new Error("Invalid model response; action batch rejected.");
        }
        if (part.type === "tool-call") {
          ids.add(part.toolCallId);
          if (ids.size > MAX_STEP_TOOL_CALLS) throw new Error("Model requested too many actions in one step; action batch rejected.");
        }
      }
      if (reason === "tool-calls" && !ids.size) throw new Error("Model returned no requested actions.");
      // The Responses adapter marks commentary separately. Keep it in history for the provider.
      answer = answerText(reply.content);
      const said: any[] = [];
      const calls: any[] = [];
      for (const part of Array.isArray(reply.content) ? reply.content : []) {
        if (reasoningFailed) break;
        if (part?.type === "reasoning" && typeof part.text === "string") {
          showReasoning(part.text);
          said.push({ type: "reasoning", text: part.text, ...partOptions(part) });
        } else if (part?.type === "text" && typeof part.text === "string") {
          said.push({ type: "text", text: part.text, ...partOptions(part) });
        } else if (part?.type === "tool-call" && typeof part.toolCallId === "string" && typeof part.toolName === "string") {
          let args: unknown = part.input;
          if (typeof args === "string") { try { args = JSON.parse(args); } catch { args = undefined; } }
          const known = Object.hasOwn(turn.tools, part.toolName);
          calls.push({ part, args, known });
          said.push({ type: "tool-call", toolCallId: part.toolCallId, toolName: part.toolName, input: replayInput(part.toolName, args ?? {}), ...partOptions(part) });
        }
      }
      if (reasoningFailed) break;
      if (said.length) history.push({ role: "assistant", content: said });
      if (!calls.length) break;
      const outputs: any[] = [];
      for (const { part, args, known } of calls) {
        let result: ToolResult;
        if (known) result = await turn.tools[part.toolName].execute(args);
        else {
          // A model-chosen name is untrusted text, so an unknown one is never shown.
          const invocationId = randomUUID();
          turn.report({ toolName: "unknown", phase: "requested" }, invocationId);
          turn.report({ toolName: "unknown", phase: "failed" }, invocationId);
          result = feedback("Unknown tool; action rejected.");
        }
        outputs.push({ type: "tool-result", toolCallId: part.toolCallId, toolName: part.toolName, output: { type: "content", value: result.content.map((item) =>
          item.type === "image" ? { type: "media", mediaType: item.mimeType, data: item.data } : item) } });
      }
      history.push({ role: "tool", content: outputs });
      if (turn.reportingFailed() || turn.isTerminated()) break;
      // Still asking for tools on the last allowed step means the budget ran out, not that the work finished.
      if (step === maxSteps - 1) stopReason = "step-limit";
    }
    checkCurrent();
    if (reasoningFailed) throw new Error("Reasoning display failed. Some actions may already have completed; inspect current state before retrying.");
    if (turn.reportingFailed()) throw new Error("Tool status output failed. Some actions may already have completed; inspect current state before retrying.");
    const display = turn.results.flatMap((result) => result.display ? [result.display] : []).join("\n");
    if (stopReason === "finished" && !answer.trim() && hideToolText && !(display && turn.isTerminated())) throw new Error("Model finished without an answer.");
    const toolText = hideToolText ? "" : turn.results.filter(result => !result.modelOnly)
      .flatMap(result => result.content.filter(part => part.type === "text").map(part => part.text)).join("\n");
    const fallback = stopReason === "finished" ? display || toolText || "Turn ended without assistant text." : "";
    const displayOnly = stopReason === "step-limit" || (turn.isTerminated() && Boolean(display));
    const text = displayOnly ? display : [answer, display].filter(Boolean).join("\n") || fallback;
    if (text) showText(text);
    checkCurrent();
    const safeHistory = messages.map(message => {
      if (!Array.isArray(message.content)) return message;
      return { ...message, content: message.content.map((part: any) => {
        if (part.type === 'tool-call') return { ...part, input: replayInput(part.toolName, part.input) };
        if (part.type === 'tool-result') return { ...part, output: replayOutput(part.toolName, part.output) };
        return part;
      }) };
    });
    return { text, messages: [...safeHistory, ...history], stopReason, actionFailed: turn.actionFailed(), ...(usage ? { usage } : {}) };
  } finally {
    turn.close();
  }
}
