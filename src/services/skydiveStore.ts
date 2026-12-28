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
  userName: "Ayuba",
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
