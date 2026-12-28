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

const ALLOWED_EXTENSIONS = new Set<ArtifactExtension>([
  "docx",
  "pdf",
  "txt",
  "md",
  "html",
  "css",
  "js",
  "ts",
  "json",
  "xml",
  "xlsx",
  "csv",
  "pptx",
]);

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
    const extCandidate = base.slice(dotIdx + 1).toLowerCase() as ArtifactExtension;
    if (ALLOWED_EXTENSIONS.has(extCandidate)) {
      return {
        fileName: base,
        extension: extCandidate,
      };
    }
  }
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
  }
}

export function buildArtifactUri(folder: string, fileName: string): string {
  return `skydive://workspace/${sanitizeFolderName(folder)}/${fileName}`;
}

export const INITIAL_FOLDERS: string[] = [
  "Web Projects/SkyDive Portfolio",
  "Documents",
  "Spreadsheets",
  "Presentations",
];

export const INITIAL_ARTIFACTS: SkyDiveArtifact[] = [
  {
    id: "art-web-html",
    name: "index.html",
    extension: "html",
    fileType: "text/html",
    category: "web",
    folder: "Web Projects/SkyDive Portfolio",
    uri: "skydive://workspace/Web Projects/SkyDive Portfolio/index.html",
    createdAt: "Today, 9:00 AM",
    updatedAt: "Today, 9:00 AM",
    sizeBytes: 980,
    origin: "skydive-manual",
    content: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Monochrome Studio</title>
</head>
<body>
  <main class="shell">
    <header class="top">
      <span class="mark">SKYDIVE STUDIO</span>
      <button id="themeBtn" class="btn">Invert Surface</button>
    </header>
    <section class="hero">
      <h1>Minimalist Architecture for Mobile Computing.</h1>
      <p>Built inside SkyDive Artifact Studio with live HTML/CSS/JS preview.</p>
      <div class="metrics">
        <div><strong>67 / 33</strong><span>Split Ratio</span></div>
        <div><strong>Monochrome</strong><span>Color System</span></div>
      </div>
    </section>
  </main>
</body>
</html>`,
  },
  {
    id: "art-web-css",
    name: "styles.css",
    extension: "css",
    fileType: "text/css",
    category: "web",
    folder: "Web Projects/SkyDive Portfolio",
    uri: "skydive://workspace/Web Projects/SkyDive Portfolio/styles.css",
    createdAt: "Today, 9:00 AM",
    updatedAt: "Today, 9:00 AM",
    sizeBytes: 640,
    origin: "skydive-manual",
    content: `body {
  margin: 0;
  font-family: "Plus Jakarta Sans", system-ui, sans-serif;
  background: #F5F5F5;
  color: #171717;
  transition: background 0.2s, color 0.2s;
}
body.dark {
  background: #171717;
  color: #FFFFFF;
}
.shell {
  max-width: 680px;
  margin: 24px auto;
  padding: 24px;
  border: 1px solid #E5E5E5;
  border-radius: 20px;
  background: #FFFFFF;
}
body.dark .shell {
  background: #262626;
  border-color: #404040;
}
.top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}
.mark { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; }
.btn {
  background: #171717;
  color: #FFFFFF;
  border: none;
  border-radius: 999px;
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
body.dark .btn { background: #FFFFFF; color: #171717; }
h1 { font-size: 28px; line-height: 1.15; margin: 0 0 12px; }
p { color: #525252; margin: 0 0 20px; }
body.dark p { color: #A3A3A3; }
.metrics {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.metrics div {
  border: 1px solid #E5E5E5;
  border-radius: 14px;
  padding: 14px;
}
body.dark .metrics div { border-color: #404040; }
.metrics strong { display: block; font-size: 20px; }
.metrics span { font-size: 12px; color: #A3A3A3; }`,
  },
  {
    id: "art-web-js",
    name: "app.js",
    extension: "js",
    fileType: "application/javascript",
    category: "code",
    folder: "Web Projects/SkyDive Portfolio",
    uri: "skydive://workspace/Web Projects/SkyDive Portfolio/app.js",
    createdAt: "Today, 9:00 AM",
    updatedAt: "Today, 9:00 AM",
    sizeBytes: 210,
    origin: "skydive-manual",
    content: `const btn = document.getElementById("themeBtn");
if (btn) {
  btn.addEventListener("click", () => {
    document.body.classList.toggle("dark");
  });
}`,
  },
  {
    id: "art-doc-brief",
    name: "SkyDive_Architecture_Summary.md",
    extension: "md",
    fileType: "text/markdown",
    category: "document",
    folder: "Documents",
    uri: "skydive://workspace/Documents/SkyDive_Architecture_Summary.md",
    createdAt: "Today, 9:15 AM",
    updatedAt: "Today, 9:15 AM",
    sizeBytes: 510,
    origin: "skydive-manual",
    content: `# SkyDive Mobile Workspace Brief

## Core Principles
- Monochrome visual hierarchy (#FFFFFF, #F5F5F5, #171717, #000000)
- Natural-language task execution across launcher apps
- Controlled Artifact Studio for DOCX, PDF, XLSX, PPTX, and Web projects

## Privacy Guarantee
- Metadata-only local index for permitted device folders
- Explicit consent required before sending external file text to cloud AI`,
  },
  {
    id: "art-sheet-budget",
    name: "Studio_Expense_Tracker.xlsx",
    extension: "xlsx",
    fileType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    category: "spreadsheet",
    folder: "Spreadsheets",
    uri: "skydive://workspace/Spreadsheets/Studio_Expense_Tracker.xlsx",
    createdAt: "Today, 9:25 AM",
    updatedAt: "Today, 9:25 AM",
    sizeBytes: 420,
    origin: "skydive-manual",
    content: `Category,Item,Cost (USD),Status
Hardware,Android Reference Device,480,Approved
Cloud,Gemini Inference Budget,65,Active
Design,Monochrome Icon System,0,Completed
Total,Combined Monthly,545,Verified`,
    structuredData: {
      kind: "spreadsheet",
      sheets: [
        {
          name: "Expenses",
          rows: [
            ["Category", "Item", "Cost (USD)", "Status"],
            ["Hardware", "Android Reference Device", 480, "Approved"],
            ["Cloud", "Gemini Inference Budget", 65, "Active"],
            ["Design", "Monochrome Icon System", 0, "Completed"],
            ["Total", "Combined Monthly", 545, "Verified"],
          ],
        },
      ],
    },
  },
  {
    id: "art-deck-overview",
    name: "SkyDive_Overview.pptx",
    extension: "pptx",
    fileType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    category: "presentation",
    folder: "Presentations",
    uri: "skydive://workspace/Presentations/SkyDive_Overview.pptx",
    createdAt: "Today, 9:30 AM",
    updatedAt: "Today, 9:30 AM",
    sizeBytes: 380,
    origin: "skydive-manual",
    content: `# SkyDive Workspace Overview
- Minimalist monochrome Android launcher
- Built-in Monaco editor & live web preview
- Real DOCX, PDF, XLSX, and PPTX export

---

# Zero-Copy File Intelligence
- Metadata-only local file indexing
- On-demand summarization with explicit user consent`,
  },
];

export function loadArtifactFolders(): string[] {
  try {
    const raw = localStorage.getItem(ARTIFACT_FOLDERS_KEY);
    if (!raw) return INITIAL_FOLDERS;
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_FOLDERS;
  } catch {
    return INITIAL_FOLDERS;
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
    if (!raw) return INITIAL_ARTIFACTS;
    const parsed = JSON.parse(raw) as SkyDiveArtifact[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_ARTIFACTS;
  } catch {
    return INITIAL_ARTIFACTS;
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
  const a = document.createElement("a");
  a.href = url;
  a.download = artifact.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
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
