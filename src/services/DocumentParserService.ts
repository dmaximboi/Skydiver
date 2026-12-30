import JSZip from "jszip";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { IndexedFileMetadata, SkyDiveArtifact } from "../types/skydive";
import { readOriginalFileBytes } from "./FileIndexService";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedDocumentResult {
  fileName: string;
  extension: string;
  extractedText: string;
  charCount: number;
  pageOrSectionCount: number;
  truncated: boolean;
  sourceMethod: "original-file-handle" | "skydive-artifact" | "metadata-only";
}

const MAX_EXTRACT_CHARS = 36_000;

async function extractPdfText(arrayBuffer: ArrayBuffer): Promise<{
  text: string;
  pages: number;
}> {
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const maxPages = Math.min(pdf.numPages, 25);
  const pageTexts: string[] = [];

  for (let p = 1; p <= maxPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .filter(Boolean);
    pageTexts.push(`[Page ${p}]\n${strings.join(" ")}`);
  }

  return { text: pageTexts.join("\n\n"), pages: pdf.numPages };
}

async function extractDocxText(arrayBuffer: ArrayBuffer): Promise<{
  text: string;
  sections: number;
}> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docXmlFile = zip.file("word/document.xml");
  if (!docXmlFile) {
    throw new Error("DOCX archive is missing word/document.xml.");
  }
  const xmlText = await docXmlFile.async("string");
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, "application/xml");
  const paragraphs = Array.from(xml.getElementsByTagName("w:p"));
  const lines: string[] = [];

  for (const p of paragraphs) {
    const runs = Array.from(p.getElementsByTagName("w:t"));
    const line = runs.map((r) => r.textContent || "").join("");
    if (line.trim()) lines.push(line.trim());
  }

  return { text: lines.join("\n"), sections: lines.length };
}

async function extractPptxText(arrayBuffer: ArrayBuffer): Promise<{
  text: string;
  slides: number;
}> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const slideNames = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/)?.[1] || 0);
      return na - nb;
    });

  if (slideNames.length === 0) {
    throw new Error("No readable slides found in PPTX file.");
  }

  const parser = new DOMParser();
  const slideTexts: string[] = [];

  for (let i = 0; i < slideNames.length; i++) {
    const xmlStr = await zip.file(slideNames[i])!.async("string");
    const xml = parser.parseFromString(xmlStr, "application/xml");
    const textNodes = Array.from(xml.getElementsByTagName("a:t"));
    const body = textNodes.map((n) => n.textContent || "").join(" ").trim();
    if (body) {
      slideTexts.push(`[Slide ${i + 1}]\n${body}`);
    }
  }

  return { text: slideTexts.join("\n\n"), slides: slideNames.length };
}

async function extractXlsxText(arrayBuffer: ArrayBuffer): Promise<{
  text: string;
  sheets: number;
}> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(arrayBuffer, { type: "array" });
  const parts = wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const csv = XLSX.utils.sheet_to_csv(ws);
    return `[Sheet: ${name}]\n${csv}`;
  });
  return { text: parts.join("\n\n"), sheets: wb.SheetNames.length };
}

export async function parseOriginalIndexedFile(
  fileMeta: IndexedFileMetadata,
  artifacts: SkyDiveArtifact[]
): Promise<ParsedDocumentResult> {
  const ext = fileMeta.extension.toLowerCase();

  // Case 1: File lives in SkyDive Artifact Studio
  if (fileMeta.artifactId) {
    const art = artifacts.find((a) => a.id === fileMeta.artifactId);
    if (!art) {
      throw new Error("Referenced SkyDive artifact could not be found.");
    }
    const truncated = art.content.length > MAX_EXTRACT_CHARS;
    const text = art.content.slice(0, MAX_EXTRACT_CHARS);
    return {
      fileName: art.name,
      extension: ext,
      extractedText: text,
      charCount: art.content.length,
      pageOrSectionCount: 1,
      truncated,
      sourceMethod: "skydive-artifact",
    };
  }

  // Case 2: Real File / FileSystemFileHandle from user's device without copying
  const originalFile = await readOriginalFileBytes(fileMeta.id);
  if (!originalFile) {
    throw new Error(
      `No active device file handle for "${fileMeta.name}". Grant folder access or pick the local file so SkyDive can read the original file without copying it.`
    );
  }

  if (originalFile.size > 40 * 1024 * 1024) {
    throw new Error(
      "File exceeds 40 MB browser extraction limit. Split or select a smaller document."
    );
  }

  let rawText = "";
  let count = 1;

  if (ext === "pdf") {
    const buf = await originalFile.arrayBuffer();
    const res = await extractPdfText(buf);
    rawText = res.text;
    count = res.pages;
  } else if (ext === "docx") {
    const buf = await originalFile.arrayBuffer();
    const res = await extractDocxText(buf);
    rawText = res.text;
    count = res.sections;
  } else if (ext === "pptx") {
    const buf = await originalFile.arrayBuffer();
    const res = await extractPptxText(buf);
    rawText = res.text;
    count = res.slides;
  } else if (ext === "xlsx") {
    const buf = await originalFile.arrayBuffer();
    const res = await extractXlsxText(buf);
    rawText = res.text;
    count = res.sheets;
  } else if (
    ["txt", "md", "csv", "html", "css", "js", "ts", "json", "xml", "log"].includes(
      ext
    )
  ) {
    rawText = await originalFile.text();
  } else {
    throw new Error(
      `Format .${ext.toUpperCase()} cannot be text-extracted in browser parser (supported: PDF, DOCX, XLSX, CSV, PPTX, TXT, MD, HTML, JSON, XML, JS, TS, CSS).`
    );
  }

  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error(
      "No readable text was extracted (file may be empty, scanned image-only PDF, or encrypted)."
    );
  }

  const truncated = trimmed.length > MAX_EXTRACT_CHARS;
  return {
    fileName: fileMeta.name,
    extension: ext,
    extractedText: trimmed.slice(0, MAX_EXTRACT_CHARS),
    charCount: trimmed.length,
    pageOrSectionCount: count,
    truncated,
    sourceMethod: "original-file-handle",
  };
}

/** Text of a file the user attached to a chat. */
export async function extractFileText(file: File): Promise<string> {
  if (file.size > 15 * 1024 * 1024) throw new Error(`${file.name} is larger than 15 MB.`);
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (ext === "pdf") return (await extractPdfText(await file.arrayBuffer())).text;
  if (ext === "docx") return (await extractDocxText(await file.arrayBuffer())).text;
  if (ext === "pptx") return (await extractPptxText(await file.arrayBuffer())).text;
  if (ext === "xlsx" || ext === "xls") return (await extractXlsxText(await file.arrayBuffer())).text;
  const text = await file.text();
  if (text.slice(0, 2000).includes("\u0000")) throw new Error(`${file.name} is not a text file the AI can read.`);
  return text;
}
