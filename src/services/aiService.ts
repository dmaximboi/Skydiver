import type { AIProviderId, PlannedToolCall } from "../types/skydive";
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
const token = window.NativeLauncher?.claimToken?.() ?? "";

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

function post(provider: AIProviderId, payload: unknown): Promise<any> {
  const native = window.NativeLauncher;
  if (!native?.aiRequest) return Promise.reject(new Error(NEEDS_APP));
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
    native.aiRequest!(token, provider, JSON.stringify(payload), id);
  });
}

async function complete(opts: {
  provider: AIProviderId;
  model: string;
  system: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  message: string;
  withTools?: boolean;
}): Promise<SendAIMessageResponse> {
  const { provider, model } = opts;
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
    // GPT-6 rejects tools on this endpoint while reasoning is on.
    ...(model.startsWith("gpt-6") && { reasoning_effort: "none" }),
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
  const models: Array<[AIProviderId, string]> = [
    ["gemini", "gemini-4-hydrogen"],
    ["openai", "gpt-6-luna"],
    ["claude", "claude-sonnet-5-6"],
    ["deepseek", "deepseek-flash"],
  ];
  const [provider, model] = models.find(([p]) => hasAIKey(p)) ?? models[0];
  const content = params.chunks.slice(0, 5).join("\n\n---\n\n").slice(0, 32000);
  const task = params.question
    ? `Answer this question from the text: ${params.question}`
    : params.kind === "news"
      ? "Provide a concise 3-bullet summary and key takeaway."
      : "Summarize: 1) Core purpose, 2) Key facts and decisions, 3) Action items if any.";
  const out = await complete({
    provider,
    model,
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
