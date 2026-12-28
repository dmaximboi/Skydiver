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
  aiModel: "gemini-4-hydrogen",
  voiceEnabled: false,
  voiceName: "Default Natural",
  voiceRate: 1.0,
  voiceVolume: 0.9,
  permissions: {
    camera: true,
    microphone: true,
    contacts: true,
    notifications: true,
    location: true,
    calendar: true,
    accessibility: true,
  },
};

export const INITIAL_NOTES: SkyDiveNote[] = [
  {
    id: "note-1",
    title: "SkyDive Architecture Brief",
    content:
      "Core launcher split: 66% light field, 34% dark charcoal field. Natural language commands route through the permission-gated Android Action Executor.",
    pinned: true,
    source: "manual",
    category: "System",
    updatedAt: "Today, 9:15 AM",
  },
  {
    id: "note-2",
    title: "Weekly Studio Essentials",
    content:
      "1. Sketch monochrome widget grids\n2. Calibrate eye tracking damping\n3. Test offline voice transcription queue",
    pinned: false,
    source: "ai",
    category: "Workspace",
    updatedAt: "Yesterday",
  },
];

export const INITIAL_TASKS: SkyDiveTask[] = [
  {
    id: "task-1",
    title: "Computer class at 2:00 PM",
    description: "Bring tablet and launcher design notes.",
    completed: false,
    dueLabel: "Today 2:00 PM",
    source: "manual",
    createdAt: "Today, 8:45 AM",
  },
  {
    id: "task-2",
    title: "Review incoming project emails",
    description: "Check Gmail thread from design lead.",
    completed: false,
    dueLabel: "Today 4:30 PM",
    source: "ai",
    createdAt: "Today, 9:20 AM",
  },
  {
    id: "task-3",
    title: "Sync morning voice memo",
    description: "Saved transcription to Notes.",
    completed: true,
    dueLabel: "Yesterday",
    source: "manual",
    createdAt: "Yesterday",
  },
];

export const INITIAL_NOTIFICATIONS: SkyDiveNotificationItem[] = [
  {
    id: "notif-1",
    app: "WhatsApp",
    title: "WhatsApp",
    body: "3 new messages",
    time: "9:56 AM",
    unread: true,
  },
  {
    id: "notif-2",
    app: "Gmail",
    title: "Gmail",
    body: "Project update",
    time: "9:20 AM",
    unread: true,
  },
  {
    id: "notif-3",
    app: "Task Reminder",
    title: "Task Reminder",
    body: "Computer class at 2:00 PM",
    time: "8:45 AM",
    unread: true,
  },
  {
    id: "notif-4",
    app: "Calendar",
    title: "Calendar",
    body: "Design sync in 45 min",
    time: "8:10 AM",
    unread: false,
  },
];

export const INITIAL_CONVERSATIONS: SkyDiveConversation[] = [
  {
    id: "conv-1",
    title: "Launcher Setup & Briefing",
    provider: "gemini",
    updatedAt: "Today, 9:30 AM",
    messages: [
      {
        id: "msg-1",
        role: "user",
        content: "Summarize what is on my schedule today.",
        timestamp: "9:30 AM",
      },
      {
        id: "msg-2",
        role: "assistant",
        content:
          "You have Computer class at 2:00 PM, a pending review of project emails, and 3 unread WhatsApp messages.",
        timestamp: "9:30 AM",
      },
    ],
  },
];

export const CONTACTS_LIST: SkyDiveContact[] = [
  {
    id: "c-1",
    name: "Ibrahim Musa",
    phone: "+234 803 412 8890",
    role: "Product Lead",
    lastContacted: "Yesterday",
  },
  {
    id: "c-2",
    name: "Zainab Bello",
    phone: "+234 809 771 2044",
    role: "Systems Engineer",
    lastContacted: "2 days ago",
  },
  {
    id: "c-3",
    name: "David Okafor",
    phone: "+234 812 550 1923",
    role: "Design Studio",
    lastContacted: "Today, 9:10 AM",
  },
  {
    id: "c-4",
    name: "Amina Yusuf",
    phone: "+234 805 319 4410",
    role: "Research",
    lastContacted: "Last week",
  },
];

export const RECENT_MUSIC_TRACKS: MusicTrack[] = [
  {
    id: "m-1",
    title: "Monochrome Drift",
    artist: "Nils Frahm (Yesterday)",
    duration: "4:18",
    playedWhen: "Yesterday, 8:40 PM",
  },
  {
    id: "m-2",
    title: "Quiet Architecture",
    artist: "Ryuichi Sakamoto",
    duration: "3:52",
    playedWhen: "Yesterday, 9:05 PM",
  },
  {
    id: "m-3",
    title: "Dot Matrix Echo",
    artist: "Kiasmos",
    duration: "5:04",
    playedWhen: "2 days ago",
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

export const INITIAL_GALLERY_PHOTOS: SkyDivePhoto[] = [
  {
    id: "img-1",
    title: "Concrete Brutalist Facade",
    dateLabel: "Yesterday · 4:12 PM",
    category: "Architecture",
    resolution: "4032 × 3024",
    cameraMeta: "24mm · f/1.8 · ISO 100",
    dataUrl: createMonochromePhotoSvg("architecture"),
  },
  {
    id: "img-2",
    title: "Hardware Eyes Prototype",
    dateLabel: "Yesterday · 11:20 AM",
    category: "Studio",
    resolution: "4032 × 3024",
    cameraMeta: "35mm · f/2.0 · ISO 200",
    dataUrl: createMonochromePhotoSvg("studio"),
  },
  {
    id: "img-3",
    title: "Silhouette Study",
    dateLabel: "Dec 14 · 6:05 PM",
    category: "Portrait",
    resolution: "3024 × 4032",
    cameraMeta: "50mm · f/1.8 · ISO 160",
    dataUrl: createMonochromePhotoSvg("portrait"),
  },
  {
    id: "img-4",
    title: "Dusk Horizon Line",
    dateLabel: "Dec 13 · 5:48 PM",
    category: "Landscape",
    resolution: "4032 × 3024",
    cameraMeta: "24mm · f/2.4 · ISO 80",
    dataUrl: createMonochromePhotoSvg("horizon"),
  },
  {
    id: "img-5",
    title: "Crosswalk Geometry",
    dateLabel: "Dec 12 · 1:15 PM",
    category: "Street",
    resolution: "4032 × 3024",
    cameraMeta: "28mm · f/2.2 · ISO 125",
    dataUrl: createMonochromePhotoSvg("street"),
  },
  {
    id: "img-6",
    title: "Concentric Monochrome",
    dateLabel: "Dec 10 · 10:02 AM",
    category: "Minimal",
    resolution: "4032 × 3024",
    cameraMeta: "50mm · f/2.8 · ISO 100",
    dataUrl: createMonochromePhotoSvg("still"),
  },
];

export function loadFromStorage<T>(key: keyof typeof STORAGE_KEYS, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[key]);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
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
