import { openApp } from "./smart";
import type { LauncherScreen } from "../types/skydive";
import { openDeviceFile, readMediaCached, searchRecords, toIndexedFiles } from "./device";
import { getInstalledDeviceApps, getNativeContacts } from "./nativeBridge";

export interface SearchResult {
  id: string;
  type: "App" | "Contact" | "Message" | "Call" | "Photo" | "Video" | "Audio" | "Note" | "Task" | "File" | "Screen";
  title: string;
  subtitle: string;
  open: () => void;
}

export interface SearchSources {
  notes: Array<{ id: string; title: string; content: string }>;
  tasks: Array<{ id: string; title: string }>;
  files: Array<{ id: string; title: string; extension: string }>;
  navigate: (screen: LauncherScreen) => void;
}

const SCREENS: Array<[LauncherScreen, string]> = [
  ["call", "Phone"], ["message", "Messages"], ["camera", "Camera"], ["gallery", "Gallery"],
  ["notes", "Notes"], ["tasks", "Tasks"], ["settings", "Settings"], ["themeUI", "Theme and wallpapers"],
  ["artifactStudio", "Studio"], ["phoneIntelligence", "Files and storage"], ["conversations", "Chats"],
];

const dial = (phone: string) => window.NativeLauncher?.dial?.(phone);
const text = (phone: string) => window.NativeLauncher?.composeSms?.(phone, "");

/** Searches everything SkyDive is allowed to see, entirely on the phone. */
export function searchPhone(query: string, sources: SearchSources, perType = 6): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const has = (...values: string[]) => values.some((v) => (v || "").toLowerCase().includes(q));
  const take = <T,>(items: T[], match: (item: T) => boolean) => items.filter(match).slice(0, perType);
  const media = readMediaCached();
  const files = toIndexedFiles(media);
  const kinds = { photos: "Photo", videos: "Video", audio: "Audio" } as const;

  return [
    ...take(getInstalledDeviceApps(), (a) => has(a.label)).map((a): SearchResult => ({
      id: `app-${a.packageName}`, type: "App", title: a.label, subtitle: "App",
      open: () => openApp(a.packageName),
    })),
    ...take(SCREENS, ([, label]) => has(label)).map(([screen, label]): SearchResult => ({
      id: `screen-${screen}`, type: "Screen", title: label, subtitle: "SkyDive",
      open: () => sources.navigate(screen),
    })),
    ...take(getNativeContacts(), (c) => has(c.name, c.phone)).map((c): SearchResult => ({
      id: `contact-${c.id}-${c.phone}`, type: "Contact", title: c.name, subtitle: c.phone,
      open: () => dial(c.phone),
    })),
    ...searchRecords("messages", q, perType).map((m, i): SearchResult => ({
      id: `sms-${i}-${m.date}`, type: "Message", title: m.name || m.phone, subtitle: m.body || "",
      open: () => text(m.phone),
    })),
    ...searchRecords("calls", q, perType).map((c, i): SearchResult => ({
      id: `call-${i}-${c.date}`, type: "Call", title: c.name || c.phone,
      subtitle: new Date(c.date).toLocaleString(), open: () => dial(c.phone),
    })),
    ...(["photos", "videos", "audio"] as const).flatMap((kind) =>
      take(files.filter((f) => f.id.startsWith(`dev-${kind}-`)), (f) => has(f.name)).map((f): SearchResult => ({
        id: f.id, type: kinds[kind], title: f.name, subtitle: f.createdAt, open: () => openDeviceFile(f),
      }))
    ),
    ...take(sources.notes, (n) => has(n.title, n.content)).map((n): SearchResult => ({
      id: `note-${n.id}`, type: "Note", title: n.title, subtitle: n.content.slice(0, 60),
      open: () => sources.navigate("notes"),
    })),
    ...take(sources.tasks, (t) => has(t.title)).map((t): SearchResult => ({
      id: `task-${t.id}`, type: "Task", title: t.title, subtitle: "Task",
      open: () => sources.navigate("tasks"),
    })),
    ...take(sources.files, (f) => has(f.title)).map((f): SearchResult => ({
      id: `file-${f.id}`, type: "File", title: `${f.title}.${f.extension}`, subtitle: "Studio",
      open: () => sources.navigate("artifactStudio"),
    })),
  ];
}

