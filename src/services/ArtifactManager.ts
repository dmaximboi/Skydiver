import { saveFile } from "./saveFile";
import type {
  ArtifactCategory,
  ArtifactEditSnapshot,
  ArtifactExtension,
  ArtifactStructuredData,
  DocumentStructuredData,
  PresentationStructuredData,
  SkyDiveArtifact,
  SpreadsheetStructuredData,
} from "../types/skydive";
import {
  documentDataToMarkdown,
  generateDocxBlob,
  generateDocumentTextBlob,
  generatePdfBlob,
  parseTextToDocumentData,
} from "./DocumentCreationService";
import {
  generateCsvBlob,
  generateXlsxBlob,
  parseContentToSpreadsheetData,
  rowsToCsv,
} from "./SpreadsheetCreationService";
import {
  generatePptxBlob,
  parseContentToPresentationData,
  presentationDataToMarkdown,
} from "./PresentationCreationService";

const ARTIFACTS_KEY = "skydive_artifacts_v1";
const ARTIFACT_HISTORY_KEY = "skydive_artifact_history_v1";
const ARTIFACT_FOLDERS_KEY = "skydive_artifact_folders_v1";

export function sanitizeFolderName(rawFolder?: string): string {
  const cleaned = (rawFolder || "Documents")
    .replace(/\.\./g, "")
    .replace(/[<>:"|?*\\]/g, "")
    .replace(/\/{2,}/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .trim();
  return cleaned || "Documents";
}

export function sanitizeFileName(rawName: string, fallbackExt: ArtifactExtension): {
  fileName: string;
  extension: ArtifactExtension;
} {
  const base = rawName
    .replace(/\.\./g, "")
    .replace(/[/\\<>:"|?*]/g, "-")
    .trim();
  const dotIdx = base.lastIndexOf(".");
  if (dotIdx > 0 && dotIdx < base.length - 1) {
    const extCandidate = base.slice(dotIdx + 1).toLowerCase();
    if (/^[a-z0-9_]{1,12}$/.test(extCandidate)) {
      return {
        fileName: base,
        extension: extCandidate,
      };
    }
  }
  // Dotfiles such as .gitignore keep their name.
  if (/^\.[A-Za-z0-9._-]+$/.test(base)) return { fileName: base, extension: base.slice(1).toLowerCase() };
  const cleanStem = (base.replace(/\.+$/, "") || "untitled-artifact").slice(0, 80);
  return {
    fileName: `${cleanStem}.${fallbackExt}`,
    extension: fallbackExt,
  };
}

export function inferCategoryAndMime(ext: ArtifactExtension): {
  category: ArtifactCategory;
  fileType: string;
} {
  switch (ext) {
    case "docx":
      return {
        category: "document",
        fileType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
    case "pdf":
      return { category: "document", fileType: "application/pdf" };
    case "txt":
      return { category: "document", fileType: "text/plain" };
    case "md":
      return { category: "document", fileType: "text/markdown" };
    case "html":
      return { category: "web", fileType: "text/html" };
    case "css":
      return { category: "web", fileType: "text/css" };
    case "js":
      return { category: "code", fileType: "application/javascript" };
    case "ts":
      return { category: "code", fileType: "application/typescript" };
    case "json":
      return { category: "data", fileType: "application/json" };
    case "xml":
      return { category: "data", fileType: "application/xml" };
    case "xlsx":
      return {
        category: "spreadsheet",
        fileType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      };
    case "csv":
      return { category: "spreadsheet", fileType: "text/csv" };
    case "pptx":
      return {
        category: "presentation",
        fileType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      };
    case "svg":
      return { category: "web", fileType: "image/svg+xml" };
    default:
      return { category: "code", fileType: "text/plain" };
  }
}

export function buildArtifactUri(folder: string, fileName: string): string {
  return `skydive://workspace/${sanitizeFolderName(folder)}/${fileName}`;
}

export function loadArtifactFolders(): string[] {
  try {
    const raw = localStorage.getItem(ARTIFACT_FOLDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as string[];
    const seededFolders = new Set(["Web Projects/SkyDive Portfolio", "Documents", "Spreadsheets", "Presentations"]);
    return Array.isArray(parsed) ? parsed.filter((folder) => !seededFolders.has(folder)) : [];
  } catch {
    return [];
  }
}

export function saveArtifactFolders(folders: string[]): void {
  try {
    localStorage.setItem(ARTIFACT_FOLDERS_KEY, JSON.stringify(folders));
  } catch {
    // Ignore storage quota exceptions
  }
}

export function loadArtifacts(): SkyDiveArtifact[] {
  try {
    const raw = localStorage.getItem(ARTIFACTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SkyDiveArtifact[];
    const seededIds = new Set(["art-web-html", "art-web-css", "art-web-js", "art-doc-brief", "art-sheet-budget", "art-deck-overview"]);
    return Array.isArray(parsed) ? parsed.filter((artifact) => !seededIds.has(artifact.id)) : [];
  } catch {
    return [];
  }
}

export function saveArtifacts(items: SkyDiveArtifact[]): void {
  try {
    localStorage.setItem(ARTIFACTS_KEY, JSON.stringify(items));
  } catch {
    // Ignore localStorage quota exceptions
  }
}

export function loadArtifactHistory(): ArtifactEditSnapshot[] {
  try {
    const raw = localStorage.getItem(ARTIFACT_HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ArtifactEditSnapshot[];
  } catch {
    return [];
  }
}

export function saveArtifactHistory(items: ArtifactEditSnapshot[]): void {
  try {
    localStorage.setItem(ARTIFACT_HISTORY_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // Ignore quota errors
  }
}

export function createArtifactRecord(params: {
  name: string;
  extension?: ArtifactExtension;
  folder?: string;
  content: string;
  structuredData?: ArtifactStructuredData;
  conversationId?: string;
  origin?: "skydive-ai" | "skydive-manual";
}): SkyDiveArtifact {
  const defaultExt = params.extension || "txt";
  const { fileName, extension } = sanitizeFileName(params.name, defaultExt);
  const folder = sanitizeFolderName(params.folder);
  const { category, fileType } = inferCategoryAndMime(extension);
  const nowLabel = new Date().toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  let structuredData = params.structuredData;
  let content = params.content;

  if (!structuredData) {
    if (extension === "docx" || extension === "pdf") {
      structuredData = parseTextToDocumentData(fileName, content);
    } else if (extension === "xlsx" || extension === "csv") {
      structuredData = parseContentToSpreadsheetData(content, "Sheet1");
      if (extension === "csv" && structuredData.kind === "spreadsheet") {
        content = rowsToCsv(structuredData.sheets[0]?.rows || []);
      }
    } else if (extension === "pptx") {
      structuredData = parseContentToPresentationData(fileName, content);
      content = presentationDataToMarkdown(structuredData);
    }
  } else if (structuredData.kind === "document" && !content) {
    content = documentDataToMarkdown(structuredData);
  } else if (structuredData.kind === "spreadsheet" && !content) {
    content = rowsToCsv(structuredData.sheets[0]?.rows || []);
  } else if (structuredData.kind === "presentation" && !content) {
    content = presentationDataToMarkdown(structuredData);
  }

  return {
    id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: fileName,
    extension,
    fileType,
    category,
    folder,
    uri: buildArtifactUri(folder, fileName),
    createdAt: `Today, ${nowLabel}`,
    updatedAt: `Today, ${nowLabel}`,
    conversationId: params.conversationId,
    sizeBytes: new Blob([content]).size,
    content,
    structuredData,
    origin: params.origin || "skydive-manual",
  };
}

export function buildDocumentStructured(
  title: string,
  subtitle: string | undefined,
  sections: Array<{ heading?: string; body: string }>
): DocumentStructuredData {
  return { kind: "document", title, subtitle, sections };
}

export function buildSpreadsheetStructured(
  sheets: Array<{ name: string; rows: Array<Array<string | number>> }>
): SpreadsheetStructuredData {
  return { kind: "spreadsheet", sheets };
}

export function buildPresentationStructured(
  title: string,
  subtitle: string | undefined,
  slides: Array<{ title: string; bullets: string[]; notes?: string }>
): PresentationStructuredData {
  return { kind: "presentation", title, subtitle, slides };
}

export async function buildArtifactBlob(artifact: SkyDiveArtifact): Promise<Blob> {
  if (artifact.extension === "docx") {
    return generateDocxBlob(
      artifact.name,
      artifact.content,
      artifact.structuredData?.kind === "document" ? artifact.structuredData : undefined
    );
  }
  if (artifact.extension === "pdf") {
    return generatePdfBlob(
      artifact.name,
      artifact.content,
      artifact.structuredData?.kind === "document" ? artifact.structuredData : undefined
    );
  }
  if (artifact.extension === "xlsx") {
    return generateXlsxBlob(
      artifact.content,
      artifact.structuredData?.kind === "spreadsheet" ? artifact.structuredData : undefined
    );
  }
  if (artifact.extension === "csv") {
    return generateCsvBlob(
      artifact.content,
      artifact.structuredData?.kind === "spreadsheet" ? artifact.structuredData : undefined
    );
  }
  if (artifact.extension === "pptx") {
    return generatePptxBlob(
      artifact.name,
      artifact.content,
      artifact.structuredData?.kind === "presentation" ? artifact.structuredData : undefined
    );
  }
  if (artifact.extension === "txt" || artifact.extension === "md" || artifact.extension === "html") {
    return generateDocumentTextBlob(artifact.extension, artifact.content, artifact.name);
  }
  return new Blob([artifact.content], { type: `${artifact.fileType};charset=utf-8` });
}

export async function exportArtifactFile(artifact: SkyDiveArtifact): Promise<{
  ok: boolean;
  fileName: string;
  sizeBytes: number;
}> {
  const blob = await buildArtifactBlob(artifact);
  const url = URL.createObjectURL(blob);
  saveFile(url, artifact.name);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { ok: true, fileName: artifact.name, sizeBytes: blob.size };
}

export async function shareArtifactFile(artifact: SkyDiveArtifact): Promise<{
  ok: boolean;
  method: "web-share" | "clipboard-download";
  message: string;
}> {
  const blob = await buildArtifactBlob(artifact);
  const file = new File([blob], artifact.name, { type: artifact.fileType });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: artifact.name,
        text: `Shared from SkyDive Artifact Studio (${artifact.uri})`,
        files: [file],
      });
      return {
        ok: true,
        method: "web-share",
        message: `Shared ${artifact.name} via system share sheet.`,
      };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return { ok: false, method: "web-share", message: "Share cancelled." };
      }
    }
  }

  // Fallback: copy text preview if text-like, otherwise trigger export download
  if (
    artifact.category === "web" ||
    artifact.category === "code" ||
    artifact.category === "data" ||
    artifact.extension === "md" ||
    artifact.extension === "txt" ||
    artifact.extension === "csv"
  ) {
    try {
      await navigator.clipboard.writeText(artifact.content);
      return {
        ok: true,
        method: "clipboard-download",
        message: `Copied ${artifact.name} content to clipboard (native share sheet unavailable in this browser).`,
      };
    } catch {
      // Fall through to file export
    }
  }

  await exportArtifactFile(artifact);
  return {
    ok: true,
    method: "clipboard-download",
    message: `Exported ${artifact.name} for sharing (native Android ACTION_SEND requires mobile host).`,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
