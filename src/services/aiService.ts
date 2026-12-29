import type { AIProviderId, PlannedToolCall } from "../types/skydive";
import { bridgeToken } from "./bridgeToken";
import { SKYDIVE_TOOLS, buildLauncherSystemPrompt, type ChatRequestBody } from "./aiTools";

// AI calls go straight from the phone to the provider, using the user's own key.
// The key is stored and attached by the native app and is never readable here.

export interface SendAIMessageResponse {
  reply: string;
  toolCalls: PlannedToolCall[];
  model?: string;
  provider?: string;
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

async function complete(opts: {
  provider: AIProviderId;
  model?: string;
  system: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  message: string;
  withTools?: boolean;
}): Promise<SendAIMessageResponse> {
  const { provider } = opts;
  const model = await resolveModel(provider, opts.model);
  const messages = [...(opts.history ?? []).slice(-8), { role: "user", content: opts.message }];

  if (provider === "claude") {
    const data = await post(provider, {
      model,
      max_tokens: 4096,
      system: opts.system,
      messages,
      ...(opts.withTools && {
        tools: SKYDIVE_TOOLS.map((t) => ({
          name: t.name,
          description: t.description,
          input_schema: t.parameters,
        })),
      }),
    });
    const blocks: any[] = data.content ?? [];
    return {
      reply: blocks.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim(),
      toolCalls: blocks
        .filter((b) => b.type === "tool_use")
        .map((b) => ({ id: b.id, name: b.name, arguments: b.input ?? {} })),
      model: data.model || model,
      provider,
    };
  }

  const data = await post(provider, {
    model,
    messages: [{ role: "system", content: opts.system }, ...messages],
    ...(opts.withTools && {
      tools: SKYDIVE_TOOLS.map((t) => ({
        type: "function",
        function: { name: t.name, description: t.description, parameters: t.parameters },
      })),
    }),
  });
  const msg = data.choices?.[0]?.message;
  return {
    reply: typeof msg?.content === "string" ? msg.content.trim() : "",
    toolCalls: (msg?.tool_calls ?? []).map((call: any, i: number) => {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(call.function?.arguments || "{}");
      } catch {
        // Ignore malformed arguments.
      }
      return { id: call.id || `call_${Date.now()}_${i}`, name: call.function?.name, arguments: args };
    }),
    model: data.model || model,
    provider,
  };
}

export async function testAIProviderConnection(
  provider: AIProviderId,
  model: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const out = await complete({
      provider,
      model,
      system: "Reply concisely.",
      message: "Respond with the single word: Ready.",
    });
    return { ok: true, message: `Connected via ${out.model}: ${out.reply || "Ready"}` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Connection test failed." };
  }
}

export async function sendSkyDivePrompt(
  payload: ChatRequestBody & {
    provider: AIProviderId;
    model: string;
  }
): Promise<SendAIMessageResponse> {
  const out = await complete({
    provider: payload.provider,
    model: payload.model,
    system: buildLauncherSystemPrompt(payload),
    history: payload.history,
    message: payload.message,
    withTools: true,
  });
  const names = out.toolCalls.map((c) => c.name.replace(/_/g, " ")).join(", ");
  return { ...out, reply: out.reply || (names ? `Executing: ${names}.` : "Done.") };
}

/** Summaries use the first provider the user has saved a key for. */
export async function summarizeContent(params: {
  title: string;
  chunks: string[];
  kind: "news" | "document";
  question?: string;
}): Promise<string> {
  const providers: AIProviderId[] = ["gemini", "openai", "claude", "deepseek"];
  const provider = providers.find(hasAIKey) ?? providers[0];
  const content = params.chunks.slice(0, 5).join("\n\n---\n\n").slice(0, 32000);
  const task = params.question
    ? `Answer this question from the text: ${params.question}`
    : params.kind === "news"
      ? "Provide a concise 3-bullet summary and key takeaway."
      : "Summarize: 1) Core purpose, 2) Key facts and decisions, 3) Action items if any.";
  const out = await complete({
    provider,
    system: "Be accurate and concise, grounded only in the provided text.",
    message: `Title: ${params.title}\n\n${content}\n\n${task}`,
  });
  if (!out.reply) throw new Error("The AI returned an empty summary.");
  return out.reply;
}

export function summarizeNewsOrText(params: {
  title: string;
  text: string;
  question?: string;
}): Promise<string> {
  return summarizeContent({ ...params, chunks: [params.text], kind: "news" });
}
