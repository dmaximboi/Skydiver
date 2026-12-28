import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  CheckSquare,
  Code2,
  ExternalLink,
  FileText,
  FolderSearch,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Palette,
  Phone,
  Play,
  Search,
  Settings,
  ShieldAlert,
  X,
} from "lucide-react";
import type { GoogleShortcutId, LauncherScreen } from "../../types/skydive";
import {
  launchNativeOrWeb,
  loadAppUsage,
  recordAppLaunch,
  type AppUsageRecord,
} from "../../services/nativeBridge";

export const CameraScreen: React.FC<{
  permitted: boolean;
  onGrant: () => void;
  onBack: () => void;
}> = ({ permitted, onGrant, onBack }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [status, setStatus] = useState("");
  const [capturedImage, setCapturedImage] = useState("");

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("Camera access is unavailable in this browser or Android WebView.");
      return;
    }
    try {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
      setStatus("Camera is live. Your preview stays on this device.");
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      setCameraReady(false);
      setStatus(
        name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in Android app settings and try again."
          : name === "NotFoundError"
          ? "No compatible camera was found on this device."
          : "The camera could not start. Close other camera apps and try again."
      );
    }
  };

  useEffect(() => {
    if (permitted) void startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [permitted]);

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setStatus("The camera is not ready to capture yet.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setStatus("Could not prepare the captured image.");
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    setCapturedImage(dataUrl);
    const fileName = "skydive-photo-" + new Date().toISOString().replace(/[:.]/g, "-") + ".jpg";
    const base64 = dataUrl.split(",")[1] || "";
    const saved = window.NativeLauncher?.saveFile?.(base64, fileName, "image/jpeg") ?? false;
    if (!saved) {
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = fileName;
      link.click();
    }
    setStatus(saved ? "Photo saved to your device Downloads." : "Photo prepared. Your browser will handle the download.");
  };

  return (
    <div className="flex flex-col h-full bg-[#000000] text-[#FFFFFF]">
      <header className="flex items-center justify-between px-4 py-3 border-b border-[#262626] shrink-0">
        <button type="button" onClick={onBack} aria-label="Back" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#262626]">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-[15px] font-bold">Camera</h1>
        <div className="w-10" />
      </header>

      <div className="flex-1 min-h-0 flex flex-col p-4 gap-3">
        <div className="relative flex-1 min-h-[220px] rounded-3xl border border-[#333333] bg-[#111111] overflow-hidden flex items-center justify-center">
          <video ref={videoRef} autoPlay muted playsInline className={cameraReady ? "w-full h-full object-cover" : "hidden"} />
          {!cameraReady && (
            <div className="px-6 text-center flex flex-col items-center gap-3">
              <Camera className="w-10 h-10 text-[#A3A3A3]" />
              <p className="text-[13px] font-semibold">Live camera preview</p>
              <p className="text-[11px] text-[#A3A3A3]">The camera starts only after you grant permission.</p>
            </div>
          )}
          <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-[10px] text-white">
            {cameraReady ? "LIVE · ON DEVICE" : "CAMERA OFF"}
          </span>
        </div>

        {status && <p role="status" className="text-[11px] leading-relaxed text-[#D4D4D4]">{status}</p>}
        {capturedImage && (
          <div className="flex items-center gap-3 rounded-xl border border-[#333333] p-2">
            <img src={capturedImage} alt="Latest captured frame" className="w-14 h-14 rounded-lg object-cover" />
            <span className="text-[11px] text-[#D4D4D4]">Latest capture</span>
          </div>
        )}
        <div className="flex items-center justify-center gap-3">
          {!cameraReady ? (
            <button type="button" onClick={() => { if (!permitted) onGrant(); else void startCamera(); }} className="px-5 py-3 rounded-full bg-white text-black text-[13px] font-semibold">
              Allow and start camera
            </button>
          ) : (
            <>
              <button type="button" onClick={captureFrame} className="w-16 h-16 rounded-full border-4 border-white p-1 flex items-center justify-center active:scale-95">
                <span className="w-full h-full rounded-full bg-white" />
              </button>
              <button type="button" onClick={() => { streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; setCameraReady(false); }} className="px-4 py-2.5 rounded-full border border-[#555555] text-[12px]">
                Turn off
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

type DrawerGroup = "Workspace" | "Communication" | "Google & Web" | "System & Tools";
type DrawerSortMode = "groups" | "az" | "mostUsed" | "recent";

const DRAWER_GROUP_ORDER: DrawerGroup[] = [
  "Workspace",
  "Communication",
  "Google & Web",
  "System & Tools",
];

const SORT_TABS: Array<{ id: DrawerSortMode; label: string }> = [
  { id: "groups", label: "Groups" },
  { id: "az", label: "A–Z" },
  { id: "mostUsed", label: "Most Used" },
  { id: "recent", label: "Recent" },
];

export const AppDrawerScreen: React.FC<{
  onNavigate: (screen: LauncherScreen) => void;
  onOpenGoogle: (id: GoogleShortcutId) => void;
  onBack: () => void;
}> = ({ onNavigate, onOpenGoogle, onBack }) => {
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<DrawerSortMode>("groups");
  const [usage, setUsage] = useState<Record<string, AppUsageRecord>>(() =>
    loadAppUsage()
  );

  const launch = (id: string, fn: () => void) => {
    setUsage(recordAppLaunch(id));
    fn();
  };

  const apps: Array<{
    id: string;
    name: string;
    subtitle: string;
    group: DrawerGroup;
    Icon: React.ComponentType<{ className?: string }>;
    action: () => void;
  }> = useMemo(
    () => [
      { id: "artifactStudio", name: "Artifact Studio", subtitle: "Files & code editor", group: "Workspace", Icon: Code2, action: () => launch("artifactStudio", () => onNavigate("artifactStudio")) },
      { id: "phoneIntel", name: "Phone Intel", subtitle: "Indexed phone files", group: "Workspace", Icon: FolderSearch, action: () => launch("phoneIntel", () => onNavigate("phoneIntelligence")) },
      { id: "notes", name: "Notes", subtitle: "Saved notes", group: "Workspace", Icon: FileText, action: () => launch("notes", () => onNavigate("notes")) },
      { id: "tasks", name: "Tasks", subtitle: "Pending items", group: "Workspace", Icon: CheckSquare, action: () => launch("tasks", () => onNavigate("tasks")) },
      { id: "gallery", name: "Gallery", subtitle: "Photos & screenshots", group: "Workspace", Icon: ImageIcon, action: () => launch("gallery", () => onNavigate("gallery")) },
      { id: "camera", name: "Camera", subtitle: "Lens", group: "Workspace", Icon: Camera, action: () => launch("camera", () => onNavigate("camera")) },
      { id: "conversations", name: "Conversations", subtitle: "AI threads", group: "Communication", Icon: MessageCircle, action: () => launch("conversations", () => onNavigate("conversations")) },
      { id: "call", name: "Call", subtitle: "Dialer & contacts", group: "Communication", Icon: Phone, action: () => launch("call", () => onNavigate("call")) },
      { id: "message", name: "Message", subtitle: "SMS & drafts", group: "Communication", Icon: MessageSquare, action: () => launch("message", () => onNavigate("message")) },
      { id: "gmail", name: "Gmail", subtitle: "Inbox shortcut", group: "Communication", Icon: Mail, action: () => launch("gmail", () => onOpenGoogle("gmail")) },
      { id: "calendar", name: "Calendar", subtitle: "Schedule", group: "Google & Web", Icon: CalendarDays, action: () => launch("calendar", () => onOpenGoogle("calendar")) },
      { id: "location", name: "Maps", subtitle: "Location intent", group: "Google & Web", Icon: MapPin, action: () => launch("location", () => onOpenGoogle("location")) },
      { id: "playstore", name: "Play Store", subtitle: "Android apps", group: "Google & Web", Icon: Play, action: () => launch("playstore", () => onOpenGoogle("playstore")) },
      { id: "themeUI", name: "Theme & Wallpapers", subtitle: "Layout & framing", group: "System & Tools", Icon: Palette, action: () => launch("themeUI", () => onNavigate("themeUI")) },
      { id: "settings", name: "Settings", subtitle: "System, keyboard & AI", group: "System & Tools", Icon: Settings, action: () => launch("settings", () => onNavigate("settings")) },
    ],
    [onNavigate, onOpenGoogle]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? apps.filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.subtitle.toLowerCase().includes(q) ||
            a.group.toLowerCase().includes(q)
        )
      : apps;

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
  }, [apps, query, sortMode, usage]);

  const renderTile = (app: (typeof apps)[number]) => {
    const count = usage[app.id]?.count ?? 0;
    const Icon = app.Icon;
    return (
      <button
        key={app.id}
        type="button"
        onClick={app.action}
        title={`${app.name} — ${app.subtitle}`}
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
          {app.name}
        </span>
      </button>
    );
  };

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717] overflow-hidden">
      <header className="bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
        <div className="max-w-4xl mx-auto px-4 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F5F5F5] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h1 className="text-[16px] font-bold tracking-tight">App Drawer</h1>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#A3A3A3]">
              {filtered.length} / {apps.length}
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-[#F5F5F5] px-3 py-2 border border-transparent focus-within:border-[#171717] focus-within:bg-[#FFFFFF] transition-colors">
            <Search className="w-4 h-4 text-[#A3A3A3] shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filtered.length > 0) {
                  e.preventDefault();
                  filtered[0].action();
                }
              }}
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

          <div role="tablist" aria-label="Sort apps" className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {SORT_TABS.map((opt) => {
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

      <div className="flex-1 min-h-0 overflow-y-auto skydive-scroll">
        <div className="max-w-4xl mx-auto px-4 py-4 pb-8">
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] py-10 px-4 text-center text-[13px] text-[#A3A3A3]">
              No apps matched &ldquo;{query}&rdquo;.
            </div>
          ) : sortMode === "groups" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 items-start">
              {DRAWER_GROUP_ORDER.map((grp) => {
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
                        {items.map(renderTile)}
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
                  {filtered.map(renderTile)}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export const GoogleShortcutSheet: React.FC<{
  shortcut: GoogleShortcutId | null;
  searchQuery?: string | null;
  onClose: () => void;
}> = ({ shortcut, searchQuery, onClose }) => {
  if (!shortcut && !searchQuery) return null;

  const details: Record<
    GoogleShortcutId,
    { title: string; packageName: string; url: string }
  > = {
    gmail: {
      title: "Gmail",
      packageName: "com.google.android.gm",
      url: "https://mail.google.com",
    },
    calendar: {
      title: "Google Calendar",
      packageName: "com.google.android.calendar",
      url: "https://calendar.google.com",
    },
    location: {
      title: "Google Maps",
      packageName: "com.google.android.apps.maps",
      url: "https://maps.google.com",
    },
    playstore: {
      title: "Google Play Store",
      packageName: "com.android.vending",
      url: "https://play.google.com/store",
    },
  };

  const info = shortcut ? details[shortcut] : null;
  const targetUrl = searchQuery
    ? `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`
    : info?.url || "https://www.google.com";

  const handleLaunch = () => {
    if (info) {
      launchNativeOrWeb(info.packageName, info.url);
    } else {
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    }
    onClose();
  };

  return (
    <div
      className="absolute inset-0 z-50 bg-[#000000]/55 flex items-end md:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[400px] rounded-3xl bg-[#FFFFFF] text-[#171717] border border-[#E5E5E5] p-5 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h2 className="text-[16px] font-bold">
            {searchQuery ? `Search: "${searchQuery}"` : info?.title}
          </h2>
          <p className="text-[11.5px] text-[#737373] mt-0.5 font-mono-tabular">
            {searchQuery
              ? "Opens Google Search"
              : `Android package: ${info?.packageName}`}
          </p>
        </div>

        <p className="text-[12px] text-[#525252] leading-relaxed">
          Launches the real installed Android app directly when packaged as an APK, or opens the official web app in browser preview.
        </p>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-[#E5E5E5] text-[#171717] text-[13px] font-semibold"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleLaunch}
            className="flex-1 py-2.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[13px] font-semibold flex items-center justify-center gap-1.5"
          >
            <span>Open App</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
