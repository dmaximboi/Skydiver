import type { IndexedFileMetadata, SkyDiveArtifact } from "../types/skydive";
import { parseOriginalIndexedFile } from "./DocumentParserService";
import { apiUrl } from "./apiUrl";

export interface ProcessingProgress {
  stage: "Reading" | "Chunking" | "Summarizing" | "Completed" | "Error";
  percent: number;
  message: string;
}

export function chunkDocumentText(text: string, maxChunkSize = 7500): string[] {
  if (text.length <= maxChunkSize) return [text];
  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < text.length && chunks.length < 5) {
    chunks.push(text.slice(cursor, cursor + maxChunkSize));
    cursor += maxChunkSize;
  }
  return chunks;
}

export async function summarizeIndexedFile(params: {
  file: IndexedFileMetadata;
  artifacts: SkyDiveArtifact[];
  question?: string;
  onProgress?: (progress: ProcessingProgress) => void;
}): Promise<{
  summary: string;
  extractedPreview: string;
  chunkCount: number;
}> {
  const { file, artifacts, question, onProgress } = params;

  onProgress?.({
    stage: "Reading",
    percent: 25,
    message: `Reading original file "${file.name}" without duplicating...`,
  });

  const parsed = await parseOriginalIndexedFile(file, artifacts);
  const chunks = chunkDocumentText(parsed.extractedText, 7500);

  onProgress?.({
    stage: "Chunking",
    percent: 50,
    message: `Prepared ${chunks.length} chunk${chunks.length > 1 ? "s" : ""} (${parsed.charCount.toLocaleString()} chars)...`,
  });

  onProgress?.({
    stage: "Summarizing",
    percent: 75,
    message: "Generating concise summary with SkyDive AI...",
  });

  const res = await fetch(apiUrl("/api/ai/summarize"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: parsed.fileName,
      kind: "document",
      chunks,
      question,
    }),
  });

  const data = (await res.json()) as { summary?: string; error?: string };
  if (!res.ok || !data.summary) {
    throw new Error(data.error || "Failed to summarize document.");
  }

  onProgress?.({
    stage: "Completed",
    percent: 100,
    message: "Summary ready.",
  });

  return {
    summary: data.summary,
    extractedPreview: parsed.extractedText.slice(0, 800),
    chunkCount: chunks.length,
  };
}
