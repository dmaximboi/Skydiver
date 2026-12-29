import React, { useMemo, useState } from "react";
import { openDeviceFile } from "../../services/device";
import {
  FileText,
  FolderOpen,
  Search,
  Sparkles,
  ExternalLink,
  MessageSquare,
} from "lucide-react";
import type {
  IndexedFileCategory,
  IndexedFileMetadata,
} from "../../types/skydive";
import { formatBytes } from "../../services/ArtifactManager";
import type { ProcessingProgress } from "../../services/FileProcessingService";

interface FileExplorerTabProps {
  files: IndexedFileMetadata[];
  initialQuery?: string;
  initialCategory?: string;
  summarizingFileId: string | null;
  progress: ProcessingProgress | null;
  summarizeError: string | null;
  onOpenArtifact: (artifactId: string) => void;
  onRequestSummarize: (file: IndexedFileMetadata, question?: string) => void;
  onAskAiAboutFile: (file: IndexedFileMetadata) => void;
}

const CATEGORIES: Array<{ id: "all" | "recent" | IndexedFileCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "recent", label: "Recent" },
  { id: "downloads", label: "Downloads" },
  { id: "documents", label: "Documents" },
  { id: "images", label: "Images" },
  { id: "videos", label: "Videos" },
  { id: "audio", label: "Audio" },
  { id: "projects", label: "Projects" },
  { id: "ai-generated", label: "AI-Generated" },
];

const SUMMARIZABLE_EXTS = new Set([
  "pdf",
  "docx",
  "xlsx",
  "csv",
  "pptx",
  "txt",
  "md",
  "html",
  "json",
  "xml",
  "js",
  "ts",
  "css",
]);

function originLabel(origin: IndexedFileMetadata["origin"]): string {
  if (origin === "skydive") return "Created in Studio";
  if (origin === "external") return "Device Folder (Zero-Copy)";
  return "Metadata-Indexed";
}

export const FileExplorerTab: React.FC<FileExplorerTabProps> = ({
  files,
  initialQuery = "",
  initialCategory = "all",
  summarizingFileId,
  progress,
  summarizeError,
  onOpenArtifact,
  onRequestSummarize,
  onAskAiAboutFile,
}) => {
  const [category, setCategory] = useState<string>(initialCategory || "all");
  const [query, setQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState<"recent" | "name" | "size">("recent");
  const [extFilter, setExtFilter] = useState("all");
  const [expandedFileId, setExpandedFileId] = useState<string | null>(null);
  const [questionDraft, setQuestionDraft] = useState("");

  const availableExtensions = useMemo(() => {
    const set = new Set<string>();
    for (const f of files) {
      if (f.extension) set.add(f.extension.toLowerCase());
    }
    return Array.from(set).sort();
  }, [files]);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = files.filter((f) => {
      if (category !== "all" && category !== "recent") {
        if (f.category !== category) return false;
      }
      if (extFilter !== "all" && f.extension.toLowerCase() !== extFilter) {
        return false;
      }
      if (q) {
        const hay = `${f.name} ${f.sourceFolder} ${f.extension}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === "size") {
      return [...list].sort((a, b) => b.sizeBytes - a.sizeBytes);
    }
    return list;
  }, [category, extFilter, files, query, sortBy]);

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Search & Sort Controls */}
      <div className="p-3 bg-[#FFFFFF] border-b border-[#E5E5E5] space-y-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[180px] flex items-center gap-2 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-1.5">
            <Search className="w-3.5 h-3.5 text-[#A3A3A3]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search indexed files, folders, formats..."
              className="flex-1 bg-transparent text-[12.5px] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by extension"
            value={extFilter}
            onChange={(e) => setExtFilter(e.target.value)}
            className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-2.5 py-1.5 text-[11.5px] font-semibold"
          >
            <option value="all">All Types</option>
            {availableExtensions.map((ext) => (
              <option key={ext} value={ext}>
                .{ext.toUpperCase()}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort files"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "recent" | "name" | "size")}
            className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-2.5 py-1.5 text-[11.5px] font-semibold"
          >
            <option value="recent">Sort: Recent</option>
            <option value="name">Sort: Name</option>
            <option value="size">Sort: Size</option>
          </select>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                category === c.id
                  ? "bg-[#171717] text-[#FFFFFF]"
                  : "bg-[#F5F5F5] text-[#262626] hover:bg-[#E5E5E5]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Progress / Error Banner */}
      {(progress || summarizeError) && (
        <div className="px-4 py-2 bg-[#171717] text-[#FFFFFF] text-[11.5px] shrink-0">
          {summarizeError ? (
            <p>{summarizeError}</p>
          ) : progress ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span>{progress.message}</span>
                <span className="font-mono-tabular">{progress.percent}%</span>
              </div>
              <div className="h-1 bg-[#262626] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#FFFFFF] transition-all"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* File List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2 skydive-scroll">
        {filteredFiles.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-6 text-center space-y-1.5">
            <FolderOpen className="w-7 h-7 text-[#A3A3A3] mx-auto" />
            <p className="text-[13.5px] font-bold">No matching files</p>
            <p className="text-[12px] text-[#A3A3A3]">
              Try clearing your filter or grant access to a device folder in Awareness.
            </p>
          </div>
        ) : (
          filteredFiles.map((file) => {
            const canSummarize = SUMMARIZABLE_EXTS.has(file.extension.toLowerCase());
            const isSummarizing = summarizingFileId === file.id;
            const isExpanded = expandedFileId === file.id;

            return (
              <div
                key={file.id}
                className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-[#171717]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-[#171717] truncate">
                        {file.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#A3A3A3]">
                        <span className="font-mono-tabular uppercase">
                          {file.extension}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {formatBytes(file.sizeBytes)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{file.sourceFolder}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#262626] font-medium">
                          {originLabel(file.origin)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="font-mono-tabular text-[10.5px] text-[#A3A3A3] shrink-0">
                    {file.updatedAt}
                  </span>
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {file.id.startsWith("dev-") && (
                    <button
                      type="button"
                      onClick={() => openDeviceFile(file)}
                      className="px-2.5 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold"
                    >
                      Open
                    </button>
                  )}

                  {file.artifactId && (
                    <button
                      type="button"
                      onClick={() => onOpenArtifact(file.artifactId!)}
                      className="px-2.5 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open in Studio</span>
                    </button>
                  )}

                  {canSummarize && (
                    <button
                      type="button"
                      disabled={isSummarizing}
                      onClick={() => {
                        setExpandedFileId(file.id);
                        onRequestSummarize(file);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] text-[11px] font-semibold text-[#171717] hover:border-[#171717] flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isSummarizing ? "Summarizing..." : "Summarize"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onAskAiAboutFile(file)}
                    className="px-2.5 py-1 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] text-[11px] font-semibold text-[#171717] hover:border-[#171717] flex items-center gap-1 whitespace-nowrap"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>Ask AI</span>
                  </button>

                  {file.summaryText && (
                    <button
                      type="button"
                      onClick={() => setExpandedFileId(isExpanded ? null : file.id)}
                      className="px-2 py-1 text-[11px] font-semibold text-[#262626] underline ml-auto"
                    >
                      {isExpanded ? "Hide Summary" : "View Summary"}
                    </button>
                  )}
                </div>

                {/* Inline Summary & Follow-up Question */}
                {isExpanded && file.summaryText && (
                  <div className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] p-3 space-y-2">
                    <div className="flex items-center justify-between text-[10.5px] text-[#A3A3A3]">
                      <span>AI Document Summary (Source: {file.uri})</span>
                      {file.summarizedAt && <span>{file.summarizedAt}</span>}
                    </div>
                    <p className="text-[12px] text-[#171717] whitespace-pre-wrap leading-relaxed">
                      {file.summaryText}
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!questionDraft.trim()) return;
                        onRequestSummarize(file, questionDraft.trim());
                        setQuestionDraft("");
                      }}
                      className="flex gap-1.5 pt-1"
                    >
                      <input
                        type="text"
                        value={questionDraft}
                        onChange={(e) => setQuestionDraft(e.target.value)}
                        placeholder="Ask a follow-up about this file..."
                        className="flex-1 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] px-2.5 py-1 text-[11.5px] focus:outline-none focus:border-[#171717]"
                      />
                      <button
                        type="submit"
                        disabled={!questionDraft.trim() || isSummarizing}
                        className="px-2.5 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold disabled:opacity-40"
                      >
                        Ask
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
