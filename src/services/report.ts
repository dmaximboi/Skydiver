import { apiUrl } from "./apiUrl";

/** Sends an AI reply or picture description that a user flagged. */
export async function reportContent(reason: string, content: string, model: string): Promise<void> {
  const res = await fetch(apiUrl("/api/report"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason, content: content.slice(0, 4000), model }),
  });
  if (!res.ok) throw new Error("Could not send the report. Check your internet and try again.");
}
