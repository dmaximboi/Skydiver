import React, { useMemo, useState } from "react";
import {
  Activity,
  AppWindow,
  Bell,
  CalendarDays,
  Camera,
  CheckSquare,
  ChevronLeft,
  Code2,
  FileText,
  FolderSearch,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Newspaper,
  Palette,
  Phone,
  Play,
  Search,
  Settings,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { GoogleShortcutId, LauncherScreen } from "../../types/skydive";
import type { PhoneIntelTab } from "../intelligence/PhoneIntelligenceScreen";
import {
  getInstalledDeviceApps,
  openNativeIntent,
  loadAppUsage,
  recordAppLaunch,
  type AppUsageRecord,
  type NativeAppInfo,
} from "../../services/nativeBridge";

interface AllAppsPageProps {
  onGoHome: () => void;
  onNavigate: (screen: LauncherScreen) => void;
  onOpenGoogle: (id: GoogleShortcutId) => void;
  onOpenPhoneIntelTab: (tab: PhoneIntelTab) => void;
  onOpenSensorTools: () => void;
  counts: {
    notes: number;
    tasksPending: number;
    conversations: number;
    photos: number;
    artifacts: number;
    indexedFiles: number;
  };
}

type AppGroup = "Workspace" | "Communication" | "Google & Web" | "System & Tools" | "Android Apps";
type SortMode = "groups" | "az" | "mostUsed" | "recent";

interface AppEntry {
  id: string;
  name: string;
  subtitle: string;
  group: AppGroup;
  Icon: React.ComponentType<{ className?: string }>;
  onLaunch: () => void;
}

const GROUP_ORDER: AppGroup[] = [
  "Workspace",
  "Communication",
  "Google & Web",
  "System & Tools",
  "Android Apps",
];

const SORT_OPTIONS: Array<{ id: SortMode; label: string }> = [
  { id: "groups", label: "Groups" },
  { id: "az", label: "A–Z" },
  { id: "mostUsed", label: "Most Used" },
  { id: "recent", label: "Recent" },
];

export const AllAppsPage: React.FC<AllAppsPageProps> = ({
  onGoHome,
  onNavigate,
  onOpenGoogle,
  onOpenPhoneIntelTab,
  onOpenSensorTools,
  counts,
}) => {
  const [query, setQuery] = useState("");
  const [deviceApps] = useState<NativeAppInfo[]>(() => getInstalledDeviceApps());
  const [sortMode, setSortMode] = useState<SortMode>("groups");
  const [usage, setUsage] = useState<Record<string, AppUsageRecord>>(() =>
    loadAppUsage()
  );

  const launchApp = (id: string, fn: () => void) => {
    setUsage(recordAppLaunch(id));
    fn();
  };

  const allApps: AppEntry[] = useMemo(
    () => [
      {
        id: "artifactStudio",
        name: "Artifact Studio",
        subtitle: `${counts.artifacts} files`,
        group: "Workspace",
        Icon: Code2,
        onLaunch: () => launchApp("artifactStudio", () => onNavigate("artifactStudio")),
      },
      {
        id: "phoneIntel",
        name: "Phone Intel",
        subtitle: `${counts.indexedFiles} indexed`,
        group: "Workspace",
        Icon: FolderSearch,
        onLaunch: () => launchApp("phoneIntel", () => onOpenPhoneIntelTab("explorer")),
      },
      {
        id: "notes",
        name: "Notes",
        subtitle: `${counts.notes} saved`,
        group: "Workspace",
        Icon: FileText,
        onLaunch: () => launchApp("notes", () => onNavigate("notes")),
      },
      {
        id: "tasks",
        name: "Tasks",
        subtitle: `${counts.tasksPending} pending`,
        group: "Workspace",
        Icon: CheckSquare,
        onLaunch: () => launchApp("tasks", () => onNavigate("tasks")),
      },
      {
        id: "gallery",
        name: "Gallery",
        subtitle: `${counts.photos} photos`,
        group: "Workspace",
        Icon: ImageIcon,
        onLaunch: () => launchApp("gallery", () => onNavigate("gallery")),
      },
      {
        id: "camera",
        name: "Camera",
        subtitle: "Lens",
        group: "Workspace",
        Icon: Camera,
        onLaunch: () => launchApp("camera", () => onNavigate("camera")),
      },
      {
        id: "conversations",
        name: "Conversations",
        subtitle: `${counts.conversations} threads`,
        group: "Communication",
        Icon: MessageCircle,
        onLaunch: () => launchApp("conversations", () => onNavigate("conversations")),
      },
      {
        id: "call",
        name: "Call",
        subtitle: "Dialer & contacts",
        group: "Communication",
        Icon: Phone,
        onLaunch: () => launchApp("call", () => onNavigate("call")),
      },
      {
        id: "message",
        name: "Message",
        subtitle: "SMS & drafts",
        group: "Communication",
        Icon: MessageSquare,
        onLaunch: () => launchApp("message", () => onNavigate("message")),
      },
      {
        id: "gmail",
        name: "Gmail",
        subtitle: "Inbox shortcut",
        group: "Communication",
        Icon: Mail,
        onLaunch: () => launchApp("gmail", () => onOpenGoogle("gmail")),
      },
      {
        id: "calendar",
        name: "Calendar",
        subtitle: "Schedule",
        group: "Google & Web",
        Icon: CalendarDays,
        onLaunch: () => launchApp("calendar", () => onOpenGoogle("calendar")),
      },
      {
        id: "location",
        name: "Maps",
        subtitle: "Location intent",
        group: "Google & Web",
        Icon: MapPin,
        onLaunch: () => launchApp("location", () => onOpenGoogle("location")),
      },
      {
        id: "playstore",
        name: "Play Store",
        subtitle: "Android apps",
        group: "Google & Web",
        Icon: Play,
        onLaunch: () => launchApp("playstore", () => onOpenGoogle("playstore")),
      },
      {
        id: "browser",
        name: "Web Search",
        subtitle: "Google Search",
        group: "Google & Web",
        Icon: Globe,
        onLaunch: () => launchApp("browser", () => { if (!openNativeIntent("https://www.google.com")) window.alert("No browser could open Google Search."); }),
      },
      {
        id: "themeUI",
        name: "Theme & Wallpapers",
        subtitle: "Layout & framing",
        group: "System & Tools",
        Icon: Palette,
        onLaunch: () => launchApp("themeUI", () => onNavigate("themeUI")),
      },
      {
        id: "settings",
        name: "Settings",
        subtitle: "System, keyboard & AI",
        group: "System & Tools",
        Icon: Settings,
        onLaunch: () => launchApp("settings", () => onNavigate("settings")),
      },
      {
        id: "news",
        name: "News Reader",
        subtitle: "Monochrome RSS",
        group: "System & Tools",
        Icon: Newspaper,
        onLaunch: () => launchApp("news", () => onOpenPhoneIntelTab("news")),
      },
      {
        id: "storage",
        name: "Storage",
        subtitle: "Memory & cache",
        group: "System & Tools",
        Icon: HardDrive,
        onLaunch: () => launchApp("storage", () => onOpenPhoneIntelTab("storage")),
      },
      {
        id: "awareness",
        name: "File Monitor",
        subtitle: "Folder alerts",
        group: "System & Tools",
        Icon: Bell,
        onLaunch: () => launchApp("awareness", () => onOpenPhoneIntelTab("awareness")),
      },
      {
        id: "sensors",
        name: "Sensors",
        subtitle: "Tilt & executor",
        group: "System & Tools",
        Icon: SlidersHorizontal,
        onLaunch: () => launchApp("sensors", onOpenSensorTools),
      },
      {
        id: "status",
        name: "Action Log",
        subtitle: "Execution trace",
        group: "System & Tools",
        Icon: Activity,
        onLaunch: () => launchApp("status", onOpenSensorTools),
      },
      ...deviceApps.map((app) => ({
        id: `android:${app.packageName}`,
        name: app.label,
        subtitle: app.packageName,
        group: "Android Apps" as const,
        Icon: AppWindow,
        onLaunch: () => launchApp(`android:${app.packageName}`, () => {
          const opened = window.NativeLauncher?.launchPackage?.(app.packageName) ?? false;
          if (!opened) window.alert(`${app.label} could not be opened. It may have been removed or disabled.`);
        }),
      })),
    ],
    [
      deviceApps,
      counts.artifacts,
      counts.conversations,
      counts.indexedFiles,
      counts.notes,
      counts.photos,
      counts.tasksPending,
      onNavigate,
      onOpenGoogle,
      onOpenPhoneIntelTab,
      onOpenSensorTools,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? allApps.filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.subtitle.toLowerCase().includes(q) ||
            a.group.toLowerCase().includes(q)
        )
      : allApps;

    if (sortMode === "az") {
      return [...base].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortMode === "mostUsed") {
      return [...base].sort((a, b) => {
        const ca = usage[a.id]?.count ?? 0;
        const cb = usage[b.id]?.count ?? 0;
        if (cb !== ca) return cb - ca;
        return a.name.localeCompare(b.name);
      });
    }
    if (sortMode === "recent") {
      return [...base].sort((a, b) => {
        const la = usage[a.id]?.lastUsed ?? 0;
        const lb = usage[b.id]?.lastUsed ?? 0;
        if (lb !== la) return lb - la;
        return a.name.localeCompare(b.name);
      });
    }
    return base;
  }, [allApps, query, sortMode, usage]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && filtered.length > 0) {
      e.preventDefault();
      filtered[0].onLaunch();
    }
  };

  const renderIconTile = (entry: AppEntry) => {
    const { id, name, subtitle, Icon, onLaunch } = entry;
    const count = usage[id]?.count ?? 0;
    return (
      <button
        key={id}
        type="button"
        onClick={onLaunch}
        title={`${name} — ${subtitle}${count > 0 ? ` (${count} opens)` : ""}`}
        className="group flex flex-col items-center justify-start gap-1.5 px-1 py-1.5 rounded-xl hover:bg-[#F5F5F5] active:scale-[0.95] transition-all text-center min-w-0"
      >
        <span className="w-11 h-11 rounded-[14px] bg-[#F5F5F5] group-hover:bg-[#E5E5E5] flex items-center justify-center text-[#171717] transition-colors shrink-0 relative">
          <Icon className="w-5 h-5 stroke-[1.75]" />
          {sortMode === "mostUsed" && count > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#171717] text-[#FFFFFF] text-[9px] font-mono-tabular flex items-center justify-center">
              {count}
            </span>
          )}
        </span>
        <span className="text-[11px] font-medium text-[#171717] leading-tight line-clamp-2 w-full">
          {name}
        </span>
      </button>
    );
  };

  return (
    <div className="flex flex-col w-full h-full bg-[#F5F5F5] text-[#171717] overflow-hidden">
      {/* Drawer Header */}
      <header className="bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-3 pb-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onGoHome}
                className="w-8 h-8 rounded-full bg-[#F5F5F5] text-[#171717] inline-flex items-center justify-center hover:bg-[#E5E5E5] active:scale-95 transition-all shrink-0"
                aria-label="Back to Home"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-[16px] font-bold tracking-tight truncate">
                  All Apps
                </h1>
              </div>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#A3A3A3] shrink-0">
              {filtered.length} / {allApps.length}
            </span>
          </div>

          {/* Search Input */}
          <div className="flex items-center gap-2 rounded-xl bg-[#F5F5F5] px-3 py-2 border border-transparent focus-within:border-[#171717] focus-within:bg-[#FFFFFF] transition-colors">
            <Search className="w-4 h-4 text-[#A3A3A3] shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search apps, tools, or groups..."
              className="flex-1 min-w-0 bg-transparent text-[13px] text-[#171717] placeholder-[#A3A3A3] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear app filter"
                className="text-[#A3A3A3] hover:text-[#171717]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sort Mode Selector */}
          <div
            role="tablist"
            aria-label="Sort apps"
            className="flex items-center gap-1 overflow-x-auto pb-0.5"
          >
            {SORT_OPTIONS.map((opt) => {
              const active = sortMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSortMode(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors shrink-0 ${
                    active
                      ? "bg-[#171717] text-[#FFFFFF]"
                      : "bg-[#F5F5F5] text-[#525252] hover:bg-[#E5E5E5] hover:text-[#171717]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Scrollable Android Icon Drawer */}
      <div className="flex-1 min-h-0 overflow-y-auto skydive-scroll">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 pb-8">
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] py-10 px-4 text-center text-[13px] text-[#A3A3A3]">
              No apps matched &ldquo;{query}&rdquo;.
            </div>
          ) : sortMode === "groups" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 items-start">
              {GROUP_ORDER.map((grp) => {
                const items = filtered.filter((a) => a.group === grp);
                if (items.length === 0) return null;
                return (
                  <section key={grp} className="space-y-1.5">
                    <div className="flex items-center justify-between px-1.5">
                      <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#737373]">
                        {grp}
                      </h2>
                      <span className="font-mono-tabular text-[10.5px] text-[#A3A3A3]">
                        {items.length}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-3">
                      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-4 gap-x-1 gap-y-3">
                        {items.map(renderIconTile)}
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <section className="space-y-1.5">
              <div className="flex items-center justify-between px-1.5">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#737373]">
                  {sortMode === "az"
                    ? "Alphabetical (A–Z)"
                    : sortMode === "mostUsed"
                    ? "Most Used"
                    : "Recently Used"}
                </h2>
                <span className="font-mono-tabular text-[10.5px] text-[#A3A3A3]">
                  {filtered.length}
                </span>
              </div>
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-3">
                <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-x-1 gap-y-3">
                  {filtered.map(renderIconTile)}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
