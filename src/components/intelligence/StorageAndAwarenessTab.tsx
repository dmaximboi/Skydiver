import React, { useEffect, useRef, useState } from "react";
import {
  Bell,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  FileMonitoringConfig,
  IndexedFileMetadata,
  NewFileDetectionEvent,
  PermittedFolderEntry,
  WhatsAppStatusItem,
} from "../../types/skydive";
import { formatBytes } from "../../services/ArtifactManager";
import {
  gatherStorageOverview,
  type StorageOverviewSnapshot,
} from "../../services/StorageOverviewService";
import { MonoSwitch } from "../ui/MonoSwitch";

interface AwarenessPanelProps {
  folders: PermittedFolderEntry[];
  config: FileMonitoringConfig;
  newFileEvents: NewFileDetectionEvent[];
  onGrantFolderAccess: () => void;
  onBrowserFilesPicked: (files: FileList) => void;
  onRemoveFolder: (folderId: string) => void;
  onUpdateConfig: (next: FileMonitoringConfig) => void;
  onClearMetadataIndex: () => void;
  onSimulateNewFile: () => void;
  onEventAction: (
    event: NewFileDetectionEvent,
    action: "summarize" | "open" | "ask" | "dismiss"
  ) => void;
}

export const AwarenessPanel: React.FC<AwarenessPanelProps> = ({
  folders,
  config,
  newFileEvents,
  onGrantFolderAccess,
  onBrowserFilesPicked,
  onRemoveFolder,
  onUpdateConfig,
  onClearMetadataIndex,
  onSimulateNewFile,
  onEventAction,
}) => {
  const dirInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const [excludeFolderInput, setExcludeFolderInput] = useState("");
  const [excludeExtInput, setExcludeExtInput] = useState("");

  const activeEvents = newFileEvents.filter((e) => !e.dismissed);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4 skydive-scroll">
      {/* Grant Folder Permissions */}
      <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-bold">Permitted Device Folders</h2>
            <p className="text-[11.5px] text-[#A3A3A3]">
              Metadata-only indexing. Original files are read directly on demand without copying.
            </p>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#A3A3A3] shrink-0">
            {folders.length} active
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onGrantFolderAccess}
            className="px-3 py-2 rounded-xl bg-[#171717] text-[#FFFFFF] text-[12px] font-semibold flex items-center gap-1.5"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Grant Folder Access</span>
          </button>

          <button
            type="button"
            onClick={() => filesInputRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] text-[#171717] text-[12px] font-semibold flex items-center gap-1.5 hover:border-[#171717]"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Index Local Files</span>
          </button>

          <button
            type="button"
            onClick={onSimulateNewFile}
            className="px-3 py-2 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] text-[#171717] text-[12px] font-semibold hover:border-[#171717]"
          >
            Test New-File Alert
          </button>

          <input
            ref={dirInputRef}
            type="file"
            className="hidden"
            {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
            multiple
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onBrowserFilesPicked(e.target.files);
                e.target.value = "";
              }
            }}
          />
          <input
            ref={filesInputRef}
            type="file"
            className="hidden"
            multiple
            accept=".pdf,.docx,.xlsx,.csv,.pptx,.txt,.md,.html,.json,.xml,.js,.ts,.css,.png,.jpg,.jpeg"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onBrowserFilesPicked(e.target.files);
                e.target.value = "";
              }
            }}
          />
        </div>

        <div className="divide-y divide-[#E5E5E5] border-t border-[#E5E5E5]">
          {folders.map((fld) => (
            <div
              key={fld.id}
              className="py-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold truncate">{fld.label}</p>
                <p className="text-[10.5px] text-[#A3A3A3] truncate font-mono-tabular">
                  {fld.mode === "android-simulated"
                    ? "Android SAF Preview"
                    : fld.mode === "fs-access"
                      ? "File System Access API"
                      : "Browser Directory Selection"}{" "}
                  · {fld.fileCount} files · Scanned {fld.lastScannedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRemoveFolder(fld.id)}
                aria-label={`Revoke ${fld.label}`}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#A3A3A3] hover:text-[#171717]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* New File Detection Notifications */}
      <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Bell className="w-4 h-4 text-[#171717]" />
            <h2 className="text-[14px] font-bold">New File Awareness</h2>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#A3A3A3]">
            {activeEvents.length} pending
          </span>
        </div>

        {activeEvents.length === 0 ? (
          <p className="text-[12px] text-[#A3A3A3]">
            No unread new-file detections. When you add or index new files in permitted folders, quick actions appear here.
          </p>
        ) : (
          <div className="space-y-2">
            {activeEvents.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] font-bold truncate">
                    New file: {ev.fileName}
                  </p>
                  <span className="font-mono-tabular text-[10.5px] text-[#A3A3A3] shrink-0">
                    {formatBytes(ev.sizeBytes)} · {ev.detectedAt}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onEventAction(ev, "summarize")}
                    className="px-2.5 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold"
                  >
                    Summarize
                  </button>
                  <button
                    type="button"
                    onClick={() => onEventAction(ev, "open")}
                    className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] text-[11px] font-semibold"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onEventAction(ev, "ask")}
                    className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] text-[11px] font-semibold"
                  >
                    Ask AI
                  </button>
                  <button
                    type="button"
                    onClick={() => onEventAction(ev, "dismiss")}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#A3A3A3] hover:text-[#171717] ml-auto"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Monitoring & Privacy Controls */}
      <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-4 space-y-3">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#171717]" />
          <h2 className="text-[14px] font-bold">Privacy & Monitoring Controls</h2>
        </div>

        {(
          [
            {
              key: "enabled",
              label: "Folder Monitoring",
              desc: "Detect new files inside permitted folders (Android FileObserver / SAF)",
            },
            {
              key: "notifyOnDownloads",
              label: "Notify on Downloads",
              desc: "Alert when new PDFs, archives, or documents arrive in Downloads",
            },
            {
              key: "notifyOnDocuments",
              label: "Notify on Documents",
              desc: "Alert when new DOCX, XLSX, PPTX, or MD files are detected",
            },
            {
              key: "notifyOnMedia",
              label: "Notify on Media",
              desc: "Alert on newly added images, videos, or audio recordings",
            },
          ] as const
        ).map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-3 py-1.5 border-b border-[#E5E5E5] last:border-none"
          >
            <div>
              <p className="text-[12.5px] font-semibold">{item.label}</p>
              <p className="text-[11px] text-[#A3A3A3]">{item.desc}</p>
            </div>
            <MonoSwitch
              checked={config[item.key]}
              onChange={(next) =>
                onUpdateConfig({ ...config, [item.key]: next })
              }
              ariaLabel={`Toggle ${item.label}`}
            />
          </div>
        ))}

        {/* Exclusions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = excludeFolderInput.trim();
              if (!val) return;
              onUpdateConfig({
                ...config,
                excludedFolders: Array.from(new Set([...config.excludedFolders, val])),
              });
              setExcludeFolderInput("");
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={excludeFolderInput}
              onChange={(e) => setExcludeFolderInput(e.target.value)}
              placeholder="Exclude folder (e.g. Private)"
              className="flex-1 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-2.5 py-1.5 text-[11.5px]"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-xl bg-[#262626] text-[#FFFFFF] text-[11px] font-semibold"
            >
              Exclude
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = excludeExtInput.trim().replace(/^\./, "").toLowerCase();
              if (!val) return;
              onUpdateConfig({
                ...config,
                excludedExtensions: Array.from(
                  new Set([...config.excludedExtensions, val])
                ),
              });
              setExcludeExtInput("");
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={excludeExtInput}
              onChange={(e) => setExcludeExtInput(e.target.value)}
              placeholder="Exclude ext (e.g. tmp)"
              className="flex-1 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-2.5 py-1.5 text-[11.5px]"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-xl bg-[#262626] text-[#FFFFFF] text-[11px] font-semibold"
            >
              Skip
            </button>
          </form>
        </div>

        <p className="text-[11px] text-[#A3A3A3]">
          Excluded folders: {config.excludedFolders.join(", ") || "None"} · Excluded formats:{" "}
          {config.excludedExtensions.join(", ") || "None"}
        </p>

        <div className="flex items-center justify-between gap-3 py-1.5 border-t border-[#E5E5E5]">
          <div>
            <p className="text-[12.5px] font-semibold">
              Ask Before Cloud AI File Upload
            </p>
            <p className="text-[11px] text-[#A3A3A3]">
              Require confirmation prompt before sending file text to AI
            </p>
          </div>
          <MonoSwitch
            checked={!config.cloudAiDisclosureAccepted}
            onChange={(askEveryTime) =>
              onUpdateConfig({
                ...config,
                cloudAiDisclosureAccepted: !askEveryTime,
              })
            }
            ariaLabel="Toggle Cloud AI Confirmation Prompt"
          />
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={onClearMetadataIndex}
            className="px-3 py-1.5 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] text-[11.5px] font-semibold text-[#171717] hover:border-[#171717]"
          >
            Clear Metadata Index
          </button>
        </div>
      </section>
    </div>
  );
};

interface StorageAndMediaPanelProps {
  files: IndexedFileMetadata[];
  onClearSkyDiveCache: () => void;
}

export const StorageAndMediaPanel: React.FC<StorageAndMediaPanelProps> = ({
  files,
  onClearSkyDiveCache,
}) => {
  const [snapshot, setSnapshot] = useState<StorageOverviewSnapshot | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<WhatsAppStatusItem[]>([]);
  const [statusError, setStatusError] = useState<string | null>(null);
  const statusInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    gatherStorageOverview(files).then(setSnapshot);
  }, [files]);

  const handleClearCache = () => {
    onClearSkyDiveCache();
    setCacheNotice("Cleared SkyDive temporary cache & metadata index.");
    gatherStorageOverview(files).then(setSnapshot);
  };

  const handlePickStatusMedia = (list: FileList) => {
    setStatusError(null);
    const items: WhatsAppStatusItem[] = Array.from(list)
      .slice(0, 20)
      .map((f, idx) => {
        const isVideo = f.type.startsWith("video/") || /\.(mp4|mov|webm)$/i.test(f.name);
        return {
          id: `wa-${Date.now()}-${idx}`,
          name: f.name,
          mediaType: isVideo ? "video" : "image",
          sizeBytes: f.size,
          capturedAt: new Date(f.lastModified).toLocaleString(),
          previewUrl: URL.createObjectURL(f),
          folderLabel: "User Permitted Status Folder",
        };
      });
    setStatuses(items);
  };

  const handleSaveStatusCopy = (item: WhatsAppStatusItem) => {
    if (!item.previewUrl) return;
    const a = document.createElement("a");
    a.href = item.previewUrl;
    a.download = item.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4 skydive-scroll">
      {/* Storage & Memory Overview */}
      <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <HardDrive className="w-4 h-4 text-[#171717]" />
            <h2 className="text-[14px] font-bold">Storage & Memory Overview</h2>
          </div>
          <button
            type="button"
            onClick={handleClearCache}
            className="px-3 py-1 rounded-xl bg-[#171717] text-[#FFFFFF] text-[11.5px] font-semibold"
          >
            Clear App Cache
          </button>
        </div>

        {cacheNotice && (
          <p className="text-[11.5px] text-[#262626] bg-[#F5F5F5] border border-[#E5E5E5] rounded-xl px-3 py-2">
            {cacheNotice}
          </p>
        )}

        {snapshot && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] p-3">
                <p className="text-[11px] text-[#A3A3A3]">Workspace</p>
                <p className="text-[16px] font-bold font-mono-tabular mt-0.5">
                  {formatBytes(snapshot.skydiveLocalBytes)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] p-3">
                <p className="text-[11px] text-[#A3A3A3]">Indexed Device Files</p>
                <p className="text-[16px] font-bold font-mono-tabular mt-0.5">
                  {formatBytes(snapshot.indexedExternalBytes)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] p-3 col-span-2 sm:col-span-1">
                <p className="text-[11px] text-[#A3A3A3]">Browser Origin Quota</p>
                <p className="text-[16px] font-bold font-mono-tabular mt-0.5">
                  {snapshot.browserQuotaBytes
                    ? `${formatBytes(snapshot.browserUsageBytes || 0)} / ${formatBytes(snapshot.browserQuotaBytes)}`
                    : "Unavailable"}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="text-[12px] font-bold">Storage Breakdown</p>
              <div className="divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-xl">
                {snapshot.skydiveBreakdown.map((item) => (
                  <div
                    key={item.label}
                    className="px-3 py-2 flex items-center justify-between text-[12px]"
                  >
                    <span>{item.label}</span>
                    <span className="font-mono-tabular font-semibold">
                      {formatBytes(item.bytes)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="text-[12px] font-bold">Memory Diagnostics</p>
              <div className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] p-3 text-[12px] space-y-1">
                <p>
                  Device Memory Hint:{" "}
                  <span className="font-mono-tabular font-semibold">
                    {snapshot.deviceMemoryGb ? `~${snapshot.deviceMemoryGb} GB` : "Not exposed by browser"}
                  </span>
                  {snapshot.jsHeapUsedBytes !== null && snapshot.jsHeapLimitBytes !== null && (
                    <>
                      {" · "}JS Heap:{" "}
                      <span className="font-mono-tabular font-semibold">
                        {formatBytes(snapshot.jsHeapUsedBytes)} / {formatBytes(snapshot.jsHeapLimitBytes)}
                      </span>
                    </>
                  )}
                </p>
                <p className="text-[11px] text-[#A3A3A3]">
                  Platform constraint: Web browsers cannot read system-wide Android RAM or force-stop background apps. Native Android builds use StorageStatsManager and ActivityManager.MemoryInfo.
                </p>
              </div>
            </div>

            {snapshot.largeFiles.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[12px] font-bold">Largest Indexed Files</p>
                <div className="divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-xl">
                  {snapshot.largeFiles.map((f) => (
                    <div
                      key={f.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                    >
                      <span className="truncate">{f.name}</span>
                      <span className="font-mono-tabular text-[#262626] shrink-0">
                        {formatBytes(f.sizeBytes)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1 pt-1">
              <p className="text-[12px] font-bold">Cleanup Recommendations</p>
              {snapshot.recommendations.map((rec, i) => (
                <p key={i} className="text-[11.5px] text-[#262626]">
                  · {rec}
                </p>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Optional WhatsApp Status Saver (Strictly Permission-Gated) */}
      <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-[#171717]" />
              <h2 className="text-[14px] font-bold">WhatsApp Status Saver</h2>
            </div>
            <p className="text-[11.5px] text-[#A3A3A3] mt-0.5">
              Strictly permission-based. Android 11+ Scoped Storage restricts hidden .Statuses folders unless the user explicitly selects that folder via Android Storage Access Framework (SAF). SkyDive never bypasses app privacy or fabricates private media.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => statusInputRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-[#171717] text-[#FFFFFF] text-[12px] font-semibold"
          >
            Select Permitted Status Folder / Media
          </button>
          <input
            ref={statusInputRef}
            type="file"
            multiple
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                handlePickStatusMedia(e.target.files);
                e.target.value = "";
              }
            }}
          />
        </div>

        {statusError && (
          <p className="text-[11.5px] text-[#262626]">{statusError}</p>
        )}

        {statuses.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            {statuses.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] overflow-hidden flex flex-col"
              >
                {item.mediaType === "image" && item.previewUrl ? (
                  <img
                    src={item.previewUrl}
                    alt={item.name}
                    className="w-full h-24 object-cover grayscale"
                  />
                ) : (
                  <div className="w-full h-24 bg-[#171717] text-[#FFFFFF] flex items-center justify-center text-[11px] font-mono-tabular">
                    VIDEO · {formatBytes(item.sizeBytes)}
                  </div>
                )}
                <div className="p-2 space-y-1.5">
                  <p className="text-[11px] font-semibold truncate">{item.name}</p>
                  <button
                    type="button"
                    onClick={() => handleSaveStatusCopy(item)}
                    className="w-full py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold"
                  >
                    Save Copy
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
