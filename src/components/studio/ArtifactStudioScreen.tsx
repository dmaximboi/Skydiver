import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Code2,
  Download,
  Edit3,
  Eye,
  FileCode2,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderTree,
  Presentation,
  Send,
  Share2,
  Table2,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import type {
  ArtifactEditSnapshot,
  ArtifactExtension,
  SkyDiveArtifact,
} from "../../types/skydive";
import { saveFile } from "../../services/saveFile";
import {
  buildArtifactBlob,
  exportArtifactFile,
  formatBytes,
  sanitizeFolderName,
  shareArtifactFile,
} from "../../services/ArtifactManager";
import { MonacoEditorModule } from "./MonacoEditorModule";
import { LivePreviewPane } from "./LivePreviewPane";

interface ArtifactStudioScreenProps {
  artifacts: SkyDiveArtifact[];
  folders: string[];
  activeArtifactId: string;
  history: ArtifactEditSnapshot[];
  initialMode?: "editor" | "preview";
  onSelectArtifact: (id: string) => void;
  onCreateFolder: (folderPath: string) => void;
  onDeleteFolder: (folderPath: string) => void;
  onCreateArtifact: (params: {
    name: string;
    extension: ArtifactExtension;
    folder: string;
    content: string;
  }) => void;
  onSaveContent: (id: string, nextContent: string, summary?: string) => void;
  onRenameArtifact: (id: string, nextName: string) => void;
  onDeleteArtifact: (id: string) => void;
  onUndoLastEdit: (artifactId: string) => void;
  onAskAiEdit: (artifact: SkyDiveArtifact, instruction: string) => Promise<void>;
  isAiBusy: boolean;
  onBack: () => void;
}

interface FolderTreeNode {
  name: string;
  path: string;
  children: FolderTreeNode[];
  files: SkyDiveArtifact[];
  totalFiles: number;
}

const FORMAT_OPTIONS: ArtifactExtension[] = [
  "docx",
  "pdf",
  "md",
  "txt",
  "html",
  "css",
  "js",
  "ts",
  "jsx",
  "tsx",
  "py",
  "kt",
  "json",
  "xml",
  "xlsx",
  "csv",
  "pptx",
];

function getFileIcon(artifact: SkyDiveArtifact) {
  if (artifact.category === "spreadsheet") return Table2;
  if (artifact.category === "presentation") return Presentation;
  if (artifact.category === "document") return FileText;
  if (artifact.category === "data") return FileCode2;
  return Code2;
}

function getWorkspaceHint(
  artifact: SkyDiveArtifact,
  allArtifacts: SkyDiveArtifact[]
): string {
  const ext = artifact.extension.toUpperCase();
  if (artifact.category === "web" || /^(js|jsx|ts|tsx)$/.test(artifact.extension)) {
    const root = /^Web Projects\/[^/]+/.exec(artifact.folder)?.[0] ?? artifact.folder;
    const siblingCount = allArtifacts.filter((a) => a.folder === root || a.folder.startsWith(`${root}/`)).length;
    return siblingCount > 1
      ? `Project: the ${siblingCount} files in "${root}" run together in Preview (HTML, CSS, JS or React).`
      : `.${ext} file: edit below, then switch to Preview to run it.`;
  }
  if (artifact.category === "spreadsheet") {
    return `Spreadsheet (.${ext}): Comma-separated rows below render as a table in Preview and export to .${ext}.`;
  }
  if (artifact.category === "presentation") {
    return `Presentation (.pptx): Separate slides with --- on its own line; # Title and - bullets build each slide.`;
  }
  if (artifact.category === "document") {
    return `Document (.${ext}): Write Markdown headings (# / ##) and paragraphs here, then Preview or Export.`;
  }
  return `Structured file (.${ext}): Edit directly in Monaco with syntax validation, then Export or Share.`;
}

function buildFolderTree(
  folderPaths: string[],
  artifacts: SkyDiveArtifact[]
): FolderTreeNode[] {
  interface MutableNode {
    name: string;
    path: string;
    childrenMap: Map<string, MutableNode>;
    files: SkyDiveArtifact[];
  }

  const rootMap = new Map<string, MutableNode>();

  const ensurePath = (rawPath: string): MutableNode => {
    const clean = sanitizeFolderName(rawPath);
    const parts = clean.split("/").filter(Boolean);
    let currentMap = rootMap;
    let currentPath = "";
    let node!: MutableNode;

    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      let existing = currentMap.get(part);
      if (!existing) {
        existing = {
          name: part,
          path: currentPath,
          childrenMap: new Map(),
          files: [],
        };
        currentMap.set(part, existing);
      }
      node = existing;
      currentMap = existing.childrenMap;
    }
    return node;
  };

  for (const fp of folderPaths) {
    ensurePath(fp);
  }
  for (const item of artifacts) {
    const targetNode = ensurePath(item.folder);
    targetNode.files.push(item);
  }

  const finalize = (map: Map<string, MutableNode>): FolderTreeNode[] =>
    Array.from(map.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((n) => {
        const children = finalize(n.childrenMap);
        const totalFiles =
          n.files.length + children.reduce((acc, c) => acc + c.totalFiles, 0);
        return {
          name: n.name,
          path: n.path,
          children,
          files: [...n.files].sort((a, b) => a.name.localeCompare(b.name)),
          totalFiles,
        };
      });

  return finalize(rootMap);
}

export const ArtifactStudioScreen: React.FC<ArtifactStudioScreenProps> = ({
  artifacts,
  folders,
  activeArtifactId,
  history,
  initialMode = "editor",
  onSelectArtifact,
  onCreateFolder,
  onDeleteFolder,
  onCreateArtifact,
  onSaveContent,
  onRenameArtifact,
  onDeleteArtifact,
  onUndoLastEdit,
  onAskAiEdit,
  isAiBusy,
  onBack,
}) => {
  const [openTabIds, setOpenTabIds] = useState<string[]>(() =>
    activeArtifactId ? [activeArtifactId] : artifacts[0] ? [artifacts[0].id] : []
  );
  const [viewMode, setViewMode] = useState<
    "files" | "editor" | "preview" | "split"
  >(initialMode);
  const [collapsedFolders, setCollapsedFolders] = useState<
    Record<string, boolean>
  >({});
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderInput, setNewFolderInput] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newFileName, setNewFileName] = useState("Proposal_Brief");
  const [newExt, setNewExt] = useState<ArtifactExtension>("docx");
  const [newFolder, setNewFolder] = useState(folders[0] || "Documents");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");

  const activeArtifact =
    artifacts.find((a) => a.id === activeArtifactId) || artifacts[0] || null;

  const folderTree = useMemo(
    () => buildFolderTree(folders, artifacts),
    [folders, artifacts]
  );

  const availableFolderPaths = useMemo(() => {
    const set = new Set<string>(folders.map((f) => sanitizeFolderName(f)));
    for (const a of artifacts) {
      set.add(sanitizeFolderName(a.folder));
    }
    return Array.from(set).sort();
  }, [artifacts, folders]);

  const currentContent = activeArtifact
    ? drafts[activeArtifact.id] ?? activeArtifact.content
    : "";
  const hasUnsaved = activeArtifact
    ? drafts[activeArtifact.id] !== undefined &&
      drafts[activeArtifact.id] !== activeArtifact.content
    : false;

  const latestSnapshot = activeArtifact
    ? history.find((h) => h.artifactId === activeArtifact.id) || null
    : null;

  const openArtifactTab = (id: string) => {
    setOpenTabIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    onSelectArtifact(id);
    if (viewMode === "files") {
      setViewMode("editor");
    }
  };

  const closeTab = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const remaining = openTabIds.filter((t) => t !== id);
    setOpenTabIds(remaining);
    if (activeArtifact?.id === id && remaining.length > 0) {
      onSelectArtifact(remaining[remaining.length - 1]);
    }
  };

  const toggleFolderCollapse = (path: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const handleOpenNewFileInFolder = (folderPath: string) => {
    setNewFolder(folderPath);
    if (folderPath.toLowerCase().includes("web")) {
      setNewFileName("component");
      setNewExt("html");
    } else if (folderPath.toLowerCase().includes("spreadsheet")) {
      setNewFileName("Budget_Sheet");
      setNewExt("xlsx");
    } else if (folderPath.toLowerCase().includes("presentation")) {
      setNewFileName("Pitch_Deck");
      setNewExt("pptx");
    } else {
      setNewFileName("Project_Notes");
      setNewExt("docx");
    }
    setNewModalOpen(true);
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderInput.trim();
    if (!trimmed) return;
    const sanitized = sanitizeFolderName(trimmed);
    onCreateFolder(sanitized);
    setNewFolderInput("");
    setCreatingFolder(false);
    setStatusBanner(`Created folder "${sanitized}"`);
  };

  const handleSaveCurrent = () => {
    if (!activeArtifact) return;
    const text = drafts[activeArtifact.id] ?? activeArtifact.content;
    onSaveContent(activeArtifact.id, text, "Manual edit");
    setDrafts((prev) => {
      const copy = { ...prev };
      delete copy[activeArtifact.id];
      return copy;
    });
    setStatusBanner(`Saved ${activeArtifact.name}`);
  };

  const handleExport = async () => {
    if (!activeArtifact) return;
    if (hasUnsaved) handleSaveCurrent();
    const result = await exportArtifactFile({
      ...activeArtifact,
      content: currentContent,
    });
    setStatusBanner(
      `Exported ${result.fileName} (${formatBytes(result.sizeBytes)})`
    );
  };

  const handleShare = async () => {
    if (!activeArtifact) return;
    const result = await shareArtifactFile({
      ...activeArtifact,
      content: currentContent,
    });
    setStatusBanner(result.message);
  };

  const handleAiEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeArtifact || !aiPrompt.trim() || isAiBusy) return;
    const prompt = aiPrompt.trim();
    setAiPrompt("");
    await onAskAiEdit(
      { ...activeArtifact, content: currentContent },
      prompt
    );
    setDrafts((prev) => {
      const copy = { ...prev };
      delete copy[activeArtifact.id];
      return copy;
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    const starter =
      newExt === "html"
        ? `<!doctype html>\n<html>\n<body>\n  <h1>${newFileName}</h1>\n</body>\n</html>`
        : newExt === "xlsx" || newExt === "csv"
          ? ""
          : newExt === "pptx" || newExt === "docx" || newExt === "pdf" || newExt === "md"
            ? `# ${newFileName}\n`
            : "";

    const targetFolder = sanitizeFolderName(newFolder.trim() || "Documents");
    onCreateArtifact({
      name: newFileName.trim(),
      extension: newExt,
      folder: targetFolder,
      content: starter,
    });
    setNewModalOpen(false);
    setViewMode((prev) => (prev === "files" ? "editor" : prev));
    setStatusBanner(`Created ${newFileName.trim()}.${newExt} in ${targetFolder}`);
  };

  const exportFolder = async (path: string) => {
    const inside = artifacts.filter((a) => a.folder === path || a.folder.startsWith(`${path}/`));
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      for (const a of inside) {
        zip.file(`${a.folder}/${a.name}`.slice(path.length + 1), await buildArtifactBlob(a));
      }
      const url = URL.createObjectURL(await zip.generateAsync({ type: "blob", mimeType: "application/zip" }));
      const name = `${path.split("/").pop()}.zip`;
      saveFile(url, name);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatusBanner(`Exported ${name} (${inside.length} files)`);
    } catch (err) {
      setStatusBanner(err instanceof Error ? err.message : "Could not zip that folder.");
    }
  };

  const renderFolderNode = (node: FolderTreeNode, depth = 0): React.ReactNode => {
    const isCollapsed = Boolean(collapsedFolders[node.path]);
    const isEmpty = node.totalFiles === 0;

    return (
      <div key={node.path} className="space-y-0.5">
        <div
          style={{ paddingLeft: `${depth * 12 + 6}px` }}
          className="group flex items-center justify-between gap-1 pr-1.5 py-1.5 rounded-xl hover:bg-[#F5F5F5] transition-colors"
        >
          <button
            type="button"
            onClick={() => toggleFolderCollapse(node.path)}
            className="flex-1 min-w-0 flex items-center gap-1.5 text-left"
          >
            {isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5 text-[#A3A3A3] shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[#A3A3A3] shrink-0" />
            )}
            {isCollapsed ? (
              <Folder className="w-3.5 h-3.5 text-[#262626] shrink-0" />
            ) : (
              <FolderOpen className="w-3.5 h-3.5 text-[#171717] shrink-0" />
            )}
            <span className="text-[12px] font-semibold text-[#171717] truncate">
              {node.name}
            </span>
            <span className="font-mono-tabular text-[10px] text-[#A3A3A3] shrink-0">
              · {node.totalFiles}
            </span>
          </button>

          <div className="flex items-center gap-0.5 opacity-80 md:opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
            <button
              type="button"
              onClick={() => handleOpenNewFileInFolder(node.path)}
              aria-label={`New file inside ${node.name}`}
              title={`Add file to ${node.name}`}
              className="p-1 rounded-lg hover:bg-[#E5E5E5] text-[#262626]"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
            </button>
            {!isEmpty && (
              <button
                type="button"
                onClick={() => exportFolder(node.path)}
                aria-label={`Download ${node.name} as ZIP`}
                title="Download folder as ZIP"
                className="p-1 rounded-lg hover:bg-[#E5E5E5] text-[#262626]"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            )}
            {isEmpty && (
              <button
                type="button"
                onClick={() => onDeleteFolder(node.path)}
                aria-label={`Delete empty folder ${node.name}`}
                title="Remove empty folder"
                className="p-1 rounded-lg hover:bg-[#E5E5E5] text-[#A3A3A3] hover:text-[#171717]"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {!isCollapsed && (
          <div className="space-y-0.5">
            {node.children.map((child) => renderFolderNode(child, depth + 1))}

            {node.files.map((item) => {
              const isActive = activeArtifact?.id === item.id;
              const Icon = getFileIcon(item);

              return (
                <div
                  key={item.id}
                  style={{ paddingLeft: `${(depth + 1) * 12 + 12}px` }}
                  className={`group rounded-xl pr-1.5 py-1.5 flex items-center justify-between gap-1.5 text-[12px] transition-colors ${
                    isActive
                      ? "bg-[#171717] text-[#FFFFFF]"
                      : "hover:bg-[#F5F5F5] text-[#171717]"
                  }`}
                >
                  {renamingId === item.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (renameText.trim()) {
                          onRenameArtifact(item.id, renameText.trim());
                        }
                        setRenamingId(null);
                      }}
                      className="flex-1 flex gap-1"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onBlur={() => setRenamingId(null)}
                        className="w-full px-1.5 py-0.5 rounded bg-[#FFFFFF] text-[#171717] text-[11.5px]"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openArtifactTab(item.id)}
                      className="flex-1 min-w-0 text-left flex items-center gap-2"
                    >
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? "text-[#FFFFFF]" : "text-[#262626]"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium leading-tight">
                          {item.name}
                        </p>
                        <p
                          className={`font-mono-tabular text-[9.5px] leading-tight mt-0.5 ${
                            isActive ? "text-[#A3A3A3]" : "text-[#A3A3A3]"
                          }`}
                        >
                          {item.extension.toUpperCase()} ·{" "}
                          {formatBytes(item.sizeBytes)}
                        </p>
                      </div>
                    </button>
                  )}

                  <div className="flex items-center gap-0.5 opacity-80 md:opacity-0 group-hover:opacity-100 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(item.id);
                        setRenameText(item.name);
                      }}
                      aria-label={`Rename ${item.name}`}
                      className="p-1 rounded hover:bg-[#A3A3A3]/20"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteArtifact(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="p-1 rounded hover:bg-[#A3A3A3]/20"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}

            {node.children.length === 0 && node.files.length === 0 && (
              <p
                style={{ paddingLeft: `${(depth + 1) * 12 + 14}px` }}
                className="text-[10.5px] text-[#A3A3A3] py-1 italic"
              >
                Empty folder
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderExplorerContent = () => (
    <div className="flex flex-col h-full bg-[#FFFFFF]">
      <div className="px-3 py-2 border-b border-[#E5E5E5] flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11.5px] font-bold text-[#171717]">
          Workspace Folders ({availableFolderPaths.length})
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCreatingFolder((v) => !v)}
            aria-label="New Folder"
            title="New Folder"
            className="px-2 py-1 rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] text-[10.5px] font-semibold text-[#171717] inline-flex items-center gap-1 hover:border-[#171717]"
          >
            <FolderPlus className="w-3 h-3" />
            <span>Folder</span>
          </button>
          <button
            type="button"
            onClick={() =>
              handleOpenNewFileInFolder(
                activeArtifact?.folder || availableFolderPaths[0] || "Documents"
              )
            }
            aria-label="New File"
            title="New File"
            className="px-2 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[10.5px] font-semibold inline-flex items-center gap-1 hover:bg-[#000000]"
          >
            <FilePlus2 className="w-3 h-3" />
            <span>File</span>
          </button>
        </div>
      </div>

      {creatingFolder && (
        <form
          onSubmit={handleCreateFolderSubmit}
          className="px-2.5 py-2 border-b border-[#E5E5E5] bg-[#F5F5F5] flex items-center gap-1.5 shrink-0"
        >
          <input
            type="text"
            autoFocus
            value={newFolderInput}
            onChange={(e) => setNewFolderInput(e.target.value)}
            placeholder="e.g. Web Projects/NotesApp"
            className="flex-1 min-w-0 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] px-2.5 py-1 text-[11.5px] focus:outline-none focus:border-[#171717]"
          />
          <button
            type="submit"
            className="px-2.5 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold shrink-0"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setCreatingFolder(false)}
            aria-label="Cancel new folder"
            className="p-1 text-[#A3A3A3] hover:text-[#171717]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1 skydive-scroll">
        {folderTree.map((node) => renderFolderNode(node, 0))}
      </div>
    </div>
  );

  const effectiveDesktopMode = viewMode === "files" ? "editor" : viewMode;

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717]">
      {/* Studio Top Bar */}
      <header className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F5F5F5] shrink-0"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[14.5px] font-bold tracking-tight truncate">
              Artifact Studio
            </h1>
            <p className="text-[10.5px] text-[#A3A3A3] truncate font-mono-tabular">
              {activeArtifact
                ? `${activeArtifact.folder} / ${activeArtifact.name}`
                : "workspace://files"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              handleOpenNewFileInFolder(
                activeArtifact?.folder || availableFolderPaths[0] || "Documents"
              )
            }
            className="px-2.5 py-1.5 rounded-xl border border-[#E5E5E5] bg-[#FFFFFF] text-[11.5px] font-semibold flex items-center gap-1 hover:border-[#171717] whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New File</span>
          </button>
          {activeArtifact && (
            <>
              <button
                type="button"
                onClick={handleExport}
                className="px-2.5 py-1.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[11.5px] font-semibold flex items-center gap-1 hover:bg-[#000000] whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share artifact"
                className="w-8 h-8 rounded-xl border border-[#E5E5E5] bg-[#FFFFFF] flex items-center justify-center hover:border-[#171717] shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {/* Persistent Desktop/Tablet Folder Explorer Sidebar */}
        <aside className="hidden md:flex md:w-[255px] flex-col border-r border-[#E5E5E5] shrink-0">
          {renderExplorerContent()}
        </aside>

        {/* Center Editor + Preview Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Open File Tabs & Clear Mobile/Desktop Mode Bar */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
            <div className="flex items-center gap-1 overflow-x-auto min-w-0">
              {openTabIds
                .map((id) => artifacts.find((a) => a.id === id))
                .filter((a): a is SkyDiveArtifact => Boolean(a))
                .map((tab) => {
                  const active = activeArtifact?.id === tab.id;
                  const dirty =
                    drafts[tab.id] !== undefined &&
                    drafts[tab.id] !== tab.content;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        onSelectArtifact(tab.id);
                        if (viewMode === "files") setViewMode("editor");
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                        active
                          ? "bg-[#171717] text-[#FFFFFF] border-[#171717]"
                          : "bg-[#F5F5F5] text-[#262626] border-[#E5E5E5]"
                      }`}
                    >
                      <span>
                        {tab.name}
                        {dirty ? " *" : ""}
                      </span>
                      {openTabIds.length > 1 && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => closeTab(tab.id, e)}
                          className="opacity-70 hover:opacity-100"
                        >
                          ×
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>

            <div className="flex items-center gap-0.5 bg-[#F5F5F5] p-0.5 rounded-lg border border-[#E5E5E5] shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("files")}
                className={`md:hidden px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                  viewMode === "files"
                    ? "bg-[#171717] text-[#FFFFFF]"
                    : "text-[#262626]"
                }`}
              >
                <FolderTree className="w-3 h-3" />
                <span>Files</span>
              </button>

              {(["editor", "preview", "split"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold capitalize whitespace-nowrap ${
                    m === "split" ? "hidden lg:inline-flex" : "inline-flex"
                  } items-center gap-1 ${
                    effectiveDesktopMode === m && viewMode !== "files"
                      ? "bg-[#171717] text-[#FFFFFF]"
                      : "text-[#262626]"
                  }`}
                >
                  {m === "preview" && <Eye className="w-3 h-3" />}
                  <span>{m}</span>
                </button>
              ))}
            </div>
          </div>

          {statusBanner && (
            <div className="px-3 py-1.5 bg-[#171717] text-[#FFFFFF] text-[11.5px] flex items-center justify-between shrink-0">
              <span className="truncate">{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="text-[#A3A3A3] hover:text-[#FFFFFF] ml-2"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Contextual Workflow Strip */}
          {activeArtifact && viewMode !== "files" && (
            <div className="px-3 py-1.5 bg-[#F5F5F5] border-b border-[#E5E5E5] text-[11px] text-[#525252] truncate shrink-0">
              {getWorkspaceHint(activeArtifact, artifacts)}
            </div>
          )}

          {/* Mobile File Explorer View */}
          {viewMode === "files" ? (
            <div className="flex-1 min-h-0 md:hidden">
              {renderExplorerContent()}
            </div>
          ) : !activeArtifact ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
              <Folder className="w-8 h-8 text-[#A3A3A3]" />
              <p className="text-[14px] font-bold">No artifact selected</p>
              <button
                type="button"
                onClick={() => setNewModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#171717] text-[#FFFFFF] text-[12px] font-semibold"
              >
                Create First Artifact
              </button>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex overflow-hidden">
              {(effectiveDesktopMode === "editor" ||
                effectiveDesktopMode === "split") && (
                <div
                  className={`${
                    effectiveDesktopMode === "split"
                      ? "w-1/2 border-r border-[#E5E5E5]"
                      : "w-full"
                  } h-full min-h-0`}
                >
                  <MonacoEditorModule
                    value={currentContent}
                    extension={activeArtifact.extension}
                    onChange={(next) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [activeArtifact.id]: next,
                      }))
                    }
                    onSave={handleSaveCurrent}
                    hasUnsavedChanges={hasUnsaved}
                  />
                </div>
              )}

              {(effectiveDesktopMode === "preview" ||
                effectiveDesktopMode === "split") && (
                <div
                  className={`${
                    effectiveDesktopMode === "split" ? "w-1/2" : "w-full"
                  } h-full min-h-0`}
                >
                  <LivePreviewPane
                    artifact={{ ...activeArtifact, content: currentContent }}
                    allArtifacts={artifacts.map((a) =>
                      a.id === activeArtifact.id
                        ? { ...a, content: currentContent }
                        : a
                    )}
                  />
                </div>
              )}
            </div>
          )}

          {/* Targeted AI Edit + Undo Footer */}
          {activeArtifact && (
            <div className="px-3 py-2 bg-[#FFFFFF] border-t border-[#E5E5E5] space-y-1.5 shrink-0">
              {latestSnapshot && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#262626]">
                  <span className="truncate">
                    Last edit ({latestSnapshot.timestamp}):{" "}
                    {latestSnapshot.summary}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUndoLastEdit(activeArtifact.id)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#E5E5E5] bg-[#F5F5F5] font-semibold hover:border-[#171717] shrink-0"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>Undo</span>
                  </button>
                </div>
              )}

              <form
                onSubmit={handleAiEditSubmit}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder={`Ask AI to edit ${activeArtifact.name}...`}
                  className="flex-1 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] px-3.5 py-1.5 text-[12px] focus:outline-none focus:border-[#171717]"
                />
                <button
                  type="submit"
                  disabled={!aiPrompt.trim() || isAiBusy}
                  className="px-3 py-1.5 rounded-full bg-[#171717] text-[#FFFFFF] text-[11.5px] font-semibold flex items-center gap-1 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Send className="w-3 h-3" />
                  <span>{isAiBusy ? "Editing..." : "Apply AI Edit"}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Create New File Modal */}
      {newModalOpen && (
        <div
          className="absolute inset-0 z-50 bg-[#000000]/55 flex items-end md:items-center justify-center p-3"
          onClick={() => setNewModalOpen(false)}
        >
          <form
            onSubmit={handleCreateSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] rounded-3xl bg-[#FFFFFF] border border-[#E5E5E5] p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold">New Artifact File</h2>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F5F5F5] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold mb-1">
                File Name
              </label>
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                className="w-full rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[13px] focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold mb-1">
                Format
              </label>
              <div className="flex flex-wrap gap-1.5">
                {FORMAT_OPTIONS.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setNewExt(fmt)}
                    className={`px-2.5 py-1 rounded-lg font-mono-tabular text-[11px] font-semibold uppercase border ${
                      newExt === fmt
                        ? "bg-[#171717] text-[#FFFFFF] border-[#171717]"
                        : "bg-[#F5F5F5] text-[#262626] border-[#E5E5E5]"
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11.5px] font-semibold">
                Project Folder (use / for nested folders)
              </label>
              <select
                value={availableFolderPaths.includes(newFolder) ? newFolder : "__custom"}
                onChange={(e) => {
                  if (e.target.value !== "__custom") {
                    setNewFolder(e.target.value);
                  }
                }}
                className="w-full rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[12.5px] focus:outline-none focus:border-[#171717]"
              >
                {availableFolderPaths.map((fp) => (
                  <option key={fp} value={fp}>
                    {fp}
                  </option>
                ))}
                <option value="__custom">Custom folder path...</option>
              </select>
              <input
                type="text"
                value={newFolder}
                onChange={(e) => setNewFolder(e.target.value)}
                placeholder="e.g. Web Projects/MyApp"
                className="w-full rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[12.5px] focus:outline-none focus:border-[#171717]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[13px] font-semibold"
            >
              Create File
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
