import type { AIProviderId, PlannedToolCall } from "../types/skydive";
import { apiUrl } from "./apiUrl";

export interface SendAIMessageResponse {
  reply: string;
  toolCalls: PlannedToolCall[];
  model?: string;
  provider?: string;
}

export interface AIHealthResponse {
  ok: boolean;
  providers: Record<
    AIProviderId,
    {
      configured: boolean;
      models: string[];
      managedByEnvironment: boolean;
    }
  >;
}

export async function fetchAIHealth(): Promise<AIHealthResponse | null> {
  try {
    const res = await fetch(apiUrl("/api/ai/health"));
    if (!res.ok) return null;
    return (await res.json()) as AIHealthResponse;
  } catch {
    return null;
  }
}

export async function testAIProviderConnection(
  provider: AIProviderId,
  model: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(apiUrl("/api/ai/test"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, model }),
    });
    const data = (await res.json()) as { ok?: boolean; reply?: string; message?: string; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, message: data.error || "Connection test failed." };
    }
    return { ok: true, message: data.message || `Connected (${data.reply || "Ready"})` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Network error testing provider.",
    };
  }
}

export async function sendSkyDivePrompt(payload: {
  message: string;
  provider: AIProviderId;
  model: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  context: {
    userName: string;
    pendingTasksCount: number;
    notesCount: number;
    notificationsSummary: string;
    artifactSummary?: string;
    indexedFilesSummary?: string;
    quickNoteText?: string;
    notesSummary?: string;
    tasksSummary?: string;
    activeTheme?: string;
    activeWallpaper?: string;
  };
}): Promise<SendAIMessageResponse> {
  const res = await fetch(apiUrl("/api/ai/chat"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as SendAIMessageResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || "Failed to reach SkyDive AI service.");
  }
  return data;
}

export async function summarizeNewsOrText(params: {
  title: string;
  text: string;
  question?: string;
}): Promise<string> {
  const res = await fetch(apiUrl("/api/ai/summarize"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: params.title,
      kind: "news",
      chunks: [params.text],
      question: params.question,
    }),
  });
  const data = (await res.json()) as { summary?: string; error?: string };
  if (!res.ok || !data.summary) {
    throw new Error(data.error || "Failed to summarize article.");
  }
  return data.summary;
}

