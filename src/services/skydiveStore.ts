import type {
  SkyDiveContact,
  SkyDiveConversation,
  SkyDiveNote,
  SkyDiveNotificationItem,
  SkyDivePhoto,
  SkyDiveSettings,
  SkyDiveTask,
  MusicTrack,
  WallpaperId,
} from "../types/skydive";

const STORAGE_KEYS = {
  settings: "skydive_settings_v2",
  notes: "skydive_notes_v1",
  tasks: "skydive_tasks_v1",
  conversations: "skydive_conversations_v1",
  notifications: "skydive_notifications_v1",
  quickNote: "skydive_quick_note_v1",
} as const;

export interface WallpaperOption {
  id: WallpaperId;
  name: string;
  subtitle: string;
  imageUrl?: string;
  tone: "split" | "dark" | "light";
}

export const WALLPAPER_OPTIONS: WallpaperOption[] = [
  {
    id: "dot-split",
    name: "SkyDive Dot Split",
    subtitle: "Default 67/33 split with corner dot matrix",
    tone: "split",
  },
  {
    id: "marble-shards",
    name: "Marble Shards",
    subtitle: "Monochrome geometric stone mosaic",
    imageUrl: "/assets/aistudio/image_51e7c3b7.png",
    tone: "dark",
  },
  {
    id: "london-ink",
    name: "Ink Architecture",
    subtitle: "Hand-inked monochrome skyline study",
    imageUrl: "/assets/aistudio/image_a25cd394.png",
    tone: "light",
  },
  {
    id: "art-deco",
    name: "Obsidian Decò",
    subtitle: "Charcoal trellis with sculpted porcelain",
    imageUrl: "/assets/aistudio/image_1cbc76e9.png",
    tone: "dark",
  },
  {
    id: "organic-plaster",
    name: "Organic Plaster",
    subtitle: "Architectural matte limestone forms",
    imageUrl: "/assets/aistudio/image_bcc9c355.png",
    tone: "light",
  },
  {
    id: "paper-waves",
    name: "Paper Waves",
    subtitle: "Layered monochrome gradient curves",
    imageUrl: "/assets/aistudio/image_4a00774e.png",
    tone: "dark",
  },
  {
    id: "sand-ripples",
    name: "Sand Ripples",
    subtitle: "Sculpted greyscale desert ridges",
    imageUrl: "/assets/aistudio/image_c8975297.png",
    tone: "dark",
  },
  {
    id: "still-lake",
    name: "Still Lake",
    subtitle: "Solitary chair over misty alpine water",
    imageUrl: "/assets/aistudio/image_0f51be5c.png",
    tone: "light",
  },
  {
    id: "solitary-tree",
    name: "Solitary Tree",
    subtitle: "Lone silhouette beneath sweeping clouds",
    imageUrl: "/assets/aistudio/image_c401265d.png",
    tone: "light",
  },
  {
    id: "storm-grass",
    name: "Storm Grass",
    subtitle: "High-contrast wild grass & dark skies",
    imageUrl: "/assets/aistudio/image_d61069b5.png",
    tone: "dark",
  },
];

function createMonochromePhotoSvg(
  variant: "architecture" | "portrait" | "horizon" | "studio" | "street" | "still"
): string {
  const svgs: Record<typeof variant, string> = {
    architecture: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#171717"/><polygon points="40,300 180,40 310,300" fill="#262626"/><polygon points="180,40 310,300 400,300 400,80" fill="#F5F5F5"/><line x1="180" y1="40" x2="180" y2="300" stroke="#000000" stroke-width="2"/><circle cx="85" cy="75" r="22" fill="#E5E5E5"/></svg>`,
    portrait: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#E5E5E5"/><rect x="0" y="0" width="220" height="300" fill="#171717"/><circle cx="200" cy="115" r="46" fill="#FFFFFF"/><path d="M120 290 C120 205, 280 205, 280 290 Z" fill="#262626"/></svg>`,
    horizon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="175" fill="#F5F5F5"/><rect y="175" width="400" height="125" fill="#171717"/><path d="M0 175 Q110 120 220 175 T400 175" fill="#A3A3A3"/><circle cx="315" cy="68" r="26" fill="#171717"/></svg>`,
    studio: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#F5F5F5"/><rect x="70" y="55" width="260" height="190" rx="18" fill="#171717"/><circle cx="150" cy="150" r="34" fill="#FFFFFF"/><circle cx="250" cy="150" r="34" fill="#FFFFFF"/><circle cx="154" cy="150" r="12" fill="#000000"/><circle cx="254" cy="150" r="12" fill="#000000"/></svg>`,
    street: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#262626"/><rect x="30" y="40" width="90" height="260" fill="#171717"/><rect x="145" y="90" width="110" height="210" fill="#E5E5E5"/><rect x="280" y="20" width="90" height="280" fill="#000000"/><line x1="0" y1="265" x2="400" y2="265" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="18 12"/></svg>`,
    still: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#FFFFFF"/><circle cx="200" cy="150" r="88" fill="#171717"/><circle cx="200" cy="150" r="56" fill="#F5F5F5"/><circle cx="200" cy="150" r="22" fill="#000000"/></svg>`,
  };
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgs[variant])}`;
}

const ART: Array<[Parameters<typeof createMonochromePhotoSvg>[0], string, "dark" | "light"]> = [
  ["architecture", "Facade", "dark"],
  ["portrait", "Silhouette", "light"],
  ["horizon", "Horizon", "light"],
  ["studio", "Studio Eyes", "dark"],
  ["street", "Crosswalk", "dark"],
  ["still", "Concentric", "light"],
];
for (const [variant, name, tone] of ART) {
  WALLPAPER_OPTIONS.push({ id: `art-${variant}`, name, subtitle: "SkyDive artwork", imageUrl: createMonochromePhotoSvg(variant), tone });
}

const CUSTOM_KEY = "skydive_custom_wallpaper";

function addCustomWallpaper(imageUrl: string) {
  const index = WALLPAPER_OPTIONS.findIndex((w) => w.id === "custom");
  const entry: WallpaperOption = { id: "custom", name: "My photo", subtitle: "From your phone", imageUrl, tone: "dark" };
  if (index >= 0) WALLPAPER_OPTIONS[index] = entry;
  else WALLPAPER_OPTIONS.push(entry);
}

try {
  const saved = localStorage.getItem(CUSTOM_KEY);
  if (saved) addCustomWallpaper(saved);
} catch {
  // No storage in this context.
}

/** Downscales the picked photo so it fits in local storage. */
export async function saveCustomWallpaper(file: File): Promise<void> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.85);
  localStorage.setItem(CUSTOM_KEY, url);
  addCustomWallpaper(url);
}

export const DEFAULT_KEYPAD_LAYOUT = {
  keyHeightPx: 42,
  rowSpacingPx: 2,
  keySpacingPx: 2,
  bottomPaddingPx: 8,
  fontSizePx: 20,
} as const;

export const DEFAULT_WALLPAPER_FRAMING = {
  fit: "cover" as const,
  zoom: 1,
  posX: 50,
  posY: 50,
};

export const DEFAULT_SETTINGS: SkyDiveSettings = {
  userName: "",
  timeFormat: "12h",
  tempUnit: "C",
  weatherCity: "",
  themeMode: "split",
  launcherLayout: "minimal",
  keypadLayout: { ...DEFAULT_KEYPAD_LAYOUT },
  wallpaperId: "dot-split",
  wallpaperFraming: { ...DEFAULT_WALLPAPER_FRAMING },
  monochromeWallpaper: true,
  showDots: true,
  compactShortcuts: false,
  aiProvider: "gemini",
  aiModel: "",
  voiceEnabled: false,
  voiceName: "Default Natural",
  voiceRate: 1.0,
  voiceVolume: 0.9,
  permissions: {
    camera: false,
    microphone: false,
    contacts: false,
    notifications: false,
    location: false,
    calendar: false,
    accessibility: false,
  },
};

export const INITIAL_NOTES: SkyDiveNote[] = [];

export const INITIAL_TASKS: SkyDiveTask[] = [];

export const INITIAL_NOTIFICATIONS: SkyDiveNotificationItem[] = [];

export const INITIAL_CONVERSATIONS: SkyDiveConversation[] = [];

export const CONTACTS_LIST: SkyDiveContact[] = [];

export const RECENT_MUSIC_TRACKS: MusicTrack[] = [];

export const INITIAL_GALLERY_PHOTOS: SkyDivePhoto[] = [];

export function loadFromStorage<T>(key: keyof typeof STORAGE_KEYS, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[key]);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    if (key === "settings" && !localStorage.getItem("skydive_permission_consent_v1")) {
      localStorage.setItem("skydive_permission_consent_v1", "1");
      const oldSettings = parsed as SkyDiveSettings;
      return {
        ...oldSettings,
        permissions: {
          camera: false,
          microphone: false,
          contacts: false,
          notifications: false,
          location: false,
          calendar: false,
          accessibility: false,
        },
      } as T;
    }
    // Remove the original first-run showcase records without touching user-created data.
    const demoIds: Partial<Record<keyof typeof STORAGE_KEYS, string[]>> = {
      notes: ["note-1", "note-2"],
      tasks: ["task-1", "task-2", "task-3"],
      conversations: ["conv-1"],
      notifications: ["notif-1", "notif-2", "notif-3", "notif-4"],
    };
    const blocked = demoIds[key] ?? [];
    if (blocked.length && Array.isArray(parsed)) {
      return parsed.filter((item) => !blocked.includes(String((item as { id?: string }).id))) as T;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: keyof typeof STORAGE_KEYS, value: T): void {
  try {
    localStorage.setItem(STORAGE_KEYS[key], JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
}
