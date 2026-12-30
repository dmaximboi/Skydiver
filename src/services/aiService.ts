import type { AIProviderId, PlannedToolCall } from "../types/skydive";
import { bridgeToken } from "./bridgeToken";
import { cleanReply } from "./text";
import { SKYDIVE_TOOLS } from "./aiTools";

// AI calls go straight from the phone to the provider, using the user's own key.
// The key is stored and attached by the native app and is never readable here.

export interface SendAIMessageResponse {
  reply: string;
  model?: string;
  provider?: string;
}

export interface Turn {
  role: "user" | "assistant";
  content: string;
  /** Pictures as data URLs. */
  images?: string[];
}

export interface ToolOutcome {
  output: string;
  images?: string[];
}

const NEEDS_APP = "AI works in the SkyDive Android app, using your own API key.";

// Claimed once at startup, so embedded previews cannot use the saved key.
const token = bridgeToken;

const pending = new Map<string, (status: number, body: string) => void>();

window.__skydiveAIResult = (id, status, base64) => {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  pending.get(id)?.(status, new TextDecoder().decode(bytes));
  pending.delete(id);
};

export function hasAIKey(provider: AIProviderId): boolean {
  return Boolean(window.NativeLauncher?.hasAIKey?.(provider));
}

export function editAIKey(provider: AIProviderId): boolean {
  if (!window.NativeLauncher?.editAIKey) return false;
  window.NativeLauncher.editAIKey(token, provider);
  return true;
}

function call(provider: AIProviderId, send: (id: string) => void): Promise<any> {
  if (!window.NativeLauncher?.aiRequest) return Promise.reject(new Error(NEEDS_APP));
  if (!hasAIKey(provider)) {
    return Promise.reject(new Error("Add your API key in Settings > AI first."));
  }
  return new Promise((resolve, reject) => {
    const id = `ai_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    pending.set(id, (status, body) => {
      let data: any = {};
      try {
        data = JSON.parse(body);
      } catch {
        // Non-JSON error pages fall through to the status message.
      }
      if (status >= 200 && status < 300) resolve(data);
      else {
        const error = Array.isArray(data) ? data[0]?.error : data.error;
        reject(new Error(error?.message || (status ? `Provider returned HTTP ${status}.` : "No internet connection.")));
      }
    });
    send(id);
  });
}

async function post(provider: AIProviderId, payload: Record<string, unknown>): Promise<any> {
  const send = (body: unknown) =>
    call(provider, (id) => window.NativeLauncher!.aiRequest!(token, provider, JSON.stringify(body), id));
  try {
    return await send(payload);
  } catch (err) {
    // Some reasoning models only accept tools with reasoning switched off.
    if (err instanceof Error && err.message.includes("reasoning_effort")) {
      return send({ ...payload, reasoning_effort: "none" });
    }
    throw err;
  }
}

// Model names are never fixed in the app: each company is asked what it offers today.
const NOT_CHAT = /embed|tts|whisper|audio|image|dall|realtime|moderation|transcribe|video|sora|live|instruct|babbage|davinci|search|decision|omni|banana/i;
const EVERYDAY: Record<AIProviderId, RegExp> = {
  gemini: /^gemini.*flash(?!-lite)/,
  openai: /^gpt.*(mini|luna)/,
  claude: /sonnet/,
  deepseek: /flash|chat/,
};
const modelCache = new Map<AIProviderId, string[]>();
window.addEventListener("skydive-keys-changed", () => modelCache.clear());

export async function listModels(provider: AIProviderId): Promise<string[]> {
  const cached = modelCache.get(provider);
  if (cached) return cached;
  const data = await call(provider, (id) => window.NativeLauncher!.aiModels!(token, provider, id));
  let ids: string[] = (data.data ?? [])
    .map((m: { id: string }) => m.id.replace(/^models\//, ""))
    .filter((id: string) => !NOT_CHAT.test(id));
  if (provider === "gemini") ids = ids.filter((id) => id.startsWith("gemini"));
  if (provider === "openai") ids = ids.filter((id) => /^(gpt|o\d)/.test(id));
  // Anthropic already lists newest first; sort the others by version number.
  if (provider !== "claude") ids.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  if (ids.length) modelCache.set(provider, ids);
  return ids;
}

export function rememberModel(provider: AIProviderId, model: string): void {
  try {
    localStorage.setItem(`skydive_model_${provider}`, model);
  } catch {
    // Storage can be unavailable; the default model is used instead.
  }
}

async function resolveModel(provider: AIProviderId, wanted?: string): Promise<string> {
  const ids = await listModels(provider);
  const saved = wanted || localStorage.getItem(`skydive_model_${provider}`) || "";
  const model = ids.includes(saved) ? saved : (ids.find((id) => EVERYDAY[provider].test(id)) ?? ids[0]);
  if (!model) throw new Error("This key has no chat models available.");
  return model;
}

const MAX_ROUNDS = 6;

const openAiContent = (turn: Turn) =>
  turn.images?.length
    ? [
        { type: "text", text: turn.content || "Look at this." },
        ...turn.images.map((url) => ({ type: "image_url", image_url: { url } })),
      ]
    : turn.content;

const claudeImage = (url: string) => {
  const [head, data] = url.split(",");
  return { type: "image", source: { type: "base64", media_type: head.slice(5, head.indexOf(";")), data } };
};

const claudeContent = (turn: Turn) =>
  turn.images?.length
    ? [...turn.images.map(claudeImage), { type: "text", text: turn.content || "Look at this." }]
    : turn.content;

/** Talks to the model, runs the tools it asks for, and hands the results back until it has an answer. */
export async function runAgent(opts: {
  provider: AIProviderId;
  model?: string;
  system: string;
  turns: Turn[];
  execute?: (call: PlannedToolCall) => Promise<ToolOutcome>;
  signal?: { cancelled: boolean };
}): Promise<SendAIMessageResponse> {
  const { provider, execute } = opts;
  const model = await resolveModel(provider, opts.model);
  const claude = provider === "claude";
  // Only the latest turns are sent, and pictures only with the newest message.
  const turns = opts.turns.slice(-20).map((t, i, all) => (i === all.length - 1 ? t : { ...t, images: undefined }));
  const messages: any[] = turns.map((t) => ({ role: t.role, content: claude ? claudeContent(t) : openAiContent(t) }));
  const said: string[] = [];
  let usedModel = model;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const withTools = Boolean(execute) && round < MAX_ROUNDS - 1;
    const data = await post(
      provider,
      claude
        ? {
            model,
            max_tokens: 8192,
            system: opts.system,
            messages,
            ...(withTools && {
              tools: SKYDIVE_TOOLS.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })),
            }),
          }
        : {
            model,
            messages: [{ role: "system", content: opts.system }, ...messages],
            ...(withTools && {
              tools: SKYDIVE_TOOLS.map((t) => ({
                type: "function",
                function: { name: t.name, description: t.description, parameters: t.parameters },
              })),
            }),
          }
    );
    usedModel = data.model || model;

    const message = claude ? null : data.choices?.[0]?.message;
    const blocks: any[] = claude ? (data.content ?? []) : [];
    const text = claude
      ? blocks.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim()
      : typeof message?.content === "string"
        ? message.content.trim()
        : "";
    if (text) said.push(text);

    const calls: PlannedToolCall[] = claude
      ? blocks.filter((b) => b.type === "tool_use").map((b) => ({ id: b.id, name: b.name, arguments: b.input ?? {} }))
      : (message?.tool_calls ?? []).map((c: any, i: number) => {
          let args: Record<string, unknown> = {};
          try {
            args = JSON.parse(c.function?.arguments || "{}");
          } catch {
            args = { invalid: true };
          }
          return { id: c.id || `call_${Date.now()}_${i}`, name: c.function?.name, arguments: args };
        });
    if (!calls.length || !execute || opts.signal?.cancelled) break;

    const results: Array<{ id: string; outcome: ToolOutcome }> = [];
    for (const toolCall of calls) {
      if (opts.signal?.cancelled) break;
      let outcome: ToolOutcome;
      try {
        outcome = toolCall.arguments.invalid
          ? { output: "The arguments were not valid JSON. Try again." }
          : await execute(toolCall);
      } catch (err) {
        outcome = { output: `Failed: ${err instanceof Error ? err.message : "unknown error"}` };
      }
      results.push({ id: toolCall.id!, outcome });
    }
    if (opts.signal?.cancelled) break;

    const images = results.flatMap((r) => r.outcome.images ?? []);
    if (claude) {
      messages.push({ role: "assistant", content: blocks });
      messages.push({
        role: "user",
        content: [
          ...results.map((r) => ({ type: "tool_result", tool_use_id: r.id, content: r.outcome.output })),
          ...images.map(claudeImage),
        ],
      });
    } else {
      // The raw message goes back so provider-specific fields (signatures, reasoning) survive.
      messages.push(message);
      for (const r of results) messages.push({ role: "tool", tool_call_id: r.id, content: r.outcome.output });
      if (images.length) {
        messages.push({ role: "user", content: openAiContent({ role: "user", content: "The picture from the tool.", images }) });
      }
    }
  }

  // Earlier rounds are usually "let me look that up"; the last thing said is the answer.
  return { reply: said[said.length - 1] || "", model: usedModel, provider };
}

export async function testAIProviderConnection(
  provider: AIProviderId,
  model: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const out = await runAgent({
      provider,
      model,
      system: "Reply concisely.",
      turns: [{ role: "user", content: "Respond with the single word: Ready." }],
    });
    return { ok: true, message: `Connected via ${out.model}: ${out.reply || "Ready"}` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Connection test failed." };
  }
}

export function firstProviderWithKey(preferred?: AIProviderId): AIProviderId {
  const providers: AIProviderId[] = ["gemini", "openai", "claude", "deepseek"];
  if (preferred && hasAIKey(preferred)) return preferred;
  return providers.find(hasAIKey) ?? preferred ?? "gemini";
}

/** Summaries use the first provider the user has saved a key for. */
export async function summarizeContent(params: {
  title: string;
  chunks: string[];
  kind: "news" | "document";
  question?: string;
}): Promise<string> {
  const provider = firstProviderWithKey();
  const content = params.chunks.slice(0, 5).join("\n\n---\n\n").slice(0, 32000);
  const task = params.question
    ? `Answer this question from the text: ${params.question}`
    : params.kind === "news"
      ? "Provide a concise 3-bullet summary and key takeaway."
      : "Summarize: 1) Core purpose, 2) Key facts and decisions, 3) Action items if any.";
  const out = await runAgent({
    provider,
    system: "Be accurate and concise, grounded only in the provided text. Plain text only: no markdown symbols and no em dashes.",
    turns: [{ role: "user", content: `Title: ${params.title}\n\n${content}\n\n${task}` }],
  });
  if (!out.reply) throw new Error("The AI returned an empty summary.");
  return cleanReply(out.reply);
}

export function summarizeNewsOrText(params: {
  title: string;
  text: string;
  question?: string;
}): Promise<string> {
  return summarizeContent({ ...params, chunks: [params.text], kind: "news" });
}

// Pictures: only OpenAI and Gemini offer them. Model names are asked for, not fixed.
const IMAGE_MODEL: Partial<Record<AIProviderId, RegExp>> = { openai: /^gpt-image/, gemini: /banana|flash.*image/ };

export async function generateImage(prompt: string, preferred: AIProviderId): Promise<string> {
  const provider = [preferred, "gemini" as const, "openai" as const].find((p) => IMAGE_MODEL[p] && hasAIKey(p));
  if (!provider) throw new Error("Pictures need a Gemini or ChatGPT (OpenAI) API key. Add one in Settings > AI.");
  if (!window.NativeLauncher?.aiImage) throw new Error(NEEDS_APP);

  const list = await call(provider, (id) => window.NativeLauncher!.aiModels!(token, provider, id));
  const rank = (id: string) => (/pro|lite|mini/.test(id) ? 0 : 2) + (id.includes("banana") ? 1 : 0);
  const model = (list.data ?? [])
    .map((m: { id: string }) => m.id.replace(/^models\//, ""))
    .filter((id: string) => IMAGE_MODEL[provider]!.test(id))
    .sort((a: string, b: string) => rank(b) - rank(a) || b.localeCompare(a, undefined, { numeric: true }))[0];
  if (!model) throw new Error("This key has no picture model available.");

  const body =
    provider === "openai"
      ? { model, prompt, size: "1024x1024" }
      : { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } };
  const data = await call(provider, (id) => window.NativeLauncher!.aiImage!(token, provider, model, JSON.stringify(body), id));

  if (provider === "openai") {
    const b64 = data.data?.[0]?.b64_json;
    if (b64) return `data:image/png;base64,${b64}`;
  } else {
    const part = data.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData?.data);
    if (part) return `data:${part.inlineData.mimeType || "image/png"};base64,${part.inlineData.data}`;
  }
  throw new Error("The model did not return a picture. Try describing it differently.");
}
