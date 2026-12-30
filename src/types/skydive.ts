export type LauncherScreen =
  | "home"
  | "conversations"
  | "notes"
  | "tasks"
  | "gallery"
  | "call"
  | "message"
  | "settings"
  | "themeUI"
  | "camera"
  | "appDrawer"
  | "googleApp"
  | "artifactStudio"
  | "phoneIntelligence"
  | "smart";

export type WallpaperId =
  | "dot-split"
  | "art-deco"
  | "organic-plaster"
  | "marble-shards"
  | "london-ink"
  | "paper-waves"
  | "sand-ripples"
  | "still-lake"
  | "solitary-tree"
  | "storm-grass"
  | "custom"
  | `art-${string}`;

export interface WeatherData {
  tempC: number;
  weatherCode: number;
  condition: string;
  isDay: boolean;
  locationLabel: string;
}

export type GoogleShortcutId = "gmail" | "calendar" | "location" | "playstore";

export type EyeState =
  | "idle"
  | "listening"
  | "thinking"
  | "executing"
  | "completed"
  | "shake";

export type TaskExecutionStatus =
  | "Idle"
  | "Request received"
  | "Planning"
  | "Running"
  | "Waiting for permission"
  | "Completed"
  | "Failed"
  | "Cancelled";

export interface LiveTaskNotification {
  id: string;
  title: string;
  description: string;
  status: TaskExecutionStatus;
  progress: number;
  startTime: string;
  completionTime?: string;
  error?: string;
  steps: string[];
}

export interface SkyDiveNote {
  id: string;
  title: string;
  content: string;
  htmlContent?: string;
  /** Picture ids in the blob store. */
  images?: string[];
  pinned: boolean;
  source: "manual" | "ai" | "voice";
  category: string;
  updatedAt: string;
}

export interface SkyDiveTask {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  dueLabel: string;
  /** When to alert, in epoch ms. */
  dueAt?: number;
  repeat?: "none" | "daily" | "weekly";
  /** Instruction the assistant carries out when the task is due. */
  action?: string;
  firedAt?: number;
  source: "manual" | "ai";
  createdAt: string;
}

export interface ChatMessage {
  reported?: boolean;
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  images?: string[];
  /** Names of attached files; their text is kept for follow-up questions. */
  files?: Array<{ name: string; text: string }>;
  error?: boolean;
  toolsExecuted?: Array<{ name: string; summary: string }>;
}

export interface SkyDiveConversation {
  id: string;
  title: string;
  provider: AIProviderId;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface SkyDiveNotificationItem {
  id: string;
  app: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  actionType?: "message" | "new-file" | "task" | "ai";
  conversationId?: string;
  fileId?: string;
}

export interface SkyDivePhoto {
  id: string;
  title: string;
  dateLabel: string;
  category: string;
  resolution: string;
  cameraMeta: string;
  dataUrl: string;
}

export interface SkyDiveContact {
  id: string;
  name: string;
  phone: string;
  role: string;
  lastContacted: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  duration: string;
  playedWhen: string;
}

export type AIProviderId = "gemini" | "claude" | "openai" | "deepseek";

export type LauncherLayoutId = "minimal" | "classic";

export interface KeypadLayoutSettings {
  keyHeightPx: number;
  rowSpacingPx: number;
  keySpacingPx: number;
  bottomPaddingPx: number;
  fontSizePx: number;
}

export interface WallpaperFramingSettings {
  fit: "cover" | "contain";
  zoom: number; // 0.75 to 2.5
  posX: number; // 0 to 100
  posY: number; // 0 to 100
}

export interface SkyDiveSettings {
  userName: string;
  /** The user's own standing instructions for the assistant. */
  customInstructions?: string;
  timeFormat: "12h" | "24h";
  tempUnit: "C" | "F";
  weatherCity: string;
  themeMode: "split" | "light" | "dark";
  launcherLayout?: LauncherLayoutId;
  keypadLayout?: KeypadLayoutSettings;
  wallpaperId: WallpaperId;
  wallpaperFraming?: WallpaperFramingSettings;
  monochromeWallpaper: boolean;
  showDots: boolean;
  compactShortcuts: boolean;
  aiProvider: AIProviderId;
  aiModel: string;
  voiceEnabled: boolean;
  voiceName: string;
  voiceRate: number;
  voiceVolume: number;
  permissions: {
    camera: boolean;
    microphone: boolean;
    contacts: boolean;
    notifications: boolean;
    location: boolean;
    calendar: boolean;
    accessibility: boolean;
  };
}

export interface PlannedToolCall {
  id?: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ActionExecutionLog {
  id: string;
  timestamp: string;
  action: string;
  permissionChecked: string;
  allowed: boolean;
  detail: string;
}

/** Any file extension. */
export type ArtifactExtension = string;

export type ArtifactCategory =
  | "document"
  | "web"
  | "spreadsheet"
  | "presentation"
  | "code"
  | "data";

export interface DocumentStructuredData {
  kind: "document";
  title: string;
  subtitle?: string;
  sections: Array<{ heading?: string; body: string }>;
}

export interface SpreadsheetStructuredData {
  kind: "spreadsheet";
  sheets: Array<{
    name: string;
    rows: Array<Array<string | number>>;
  }>;
}

export interface PresentationStructuredData {
  kind: "presentation";
  title: string;
  subtitle?: string;
  slides: Array<{
    title: string;
    bullets: string[];
    notes?: string;
  }>;
}

export type ArtifactStructuredData =
  | DocumentStructuredData
  | SpreadsheetStructuredData
  | PresentationStructuredData;

export interface SkyDiveArtifact {
  id: string;
  name: string;
  extension: ArtifactExtension;
  fileType: string;
  category: ArtifactCategory;
  folder: string;
  uri: string;
  createdAt: string;
  updatedAt: string;
  conversationId?: string;
  sizeBytes: number;
  content: string;
  structuredData?: ArtifactStructuredData;
  origin: "skydive-ai" | "skydive-manual";
}

export interface ArtifactEditSnapshot {
  id: string;
  artifactId: string;
  timestamp: string;
  summary: string;
  previousName: string;
  previousContent: string;
  previousStructuredData?: ArtifactStructuredData;
}

export type IndexedFileOrigin = "skydive" | "external" | "indexed";

export type IndexedFileCategory =
  | "downloads"
  | "documents"
  | "images"
  | "videos"
  | "audio"
  | "projects"
  | "ai-generated";

export interface IndexedFileMetadata {
  id: string;
  name: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
  uri: string;
  sourceFolder: string;
  category: IndexedFileCategory;
  origin: IndexedFileOrigin;
  hasLiveHandle?: boolean;
  artifactId?: string;
  summaryText?: string;
  summarizedAt?: string;
}

export interface PermittedFolderEntry {
  id: string;
  label: string;
  pathUri: string;
  mode: "fs-access" | "browser-picker" | "android-simulated";
  grantedAt: string;
  fileCount: number;
  lastScannedAt: string;
}

export interface FileMonitoringConfig {
  enabled: boolean;
  notifyOnDownloads: boolean;
  notifyOnDocuments: boolean;
  notifyOnMedia: boolean;
  excludedFolders: string[];
  excludedExtensions: string[];
  cloudAiDisclosureAccepted: boolean;
}

export interface NewFileDetectionEvent {
  id: string;
  fileId: string;
  fileName: string;
  extension: string;
  folder: string;
  sizeBytes: number;
  detectedAt: string;
  dismissed: boolean;
}

export type NewsArticle = import("../services/newsCore").NewsItem;

export interface WhatsAppStatusItem {
  id: string;
  name: string;
  mediaType: "image" | "video";
  sizeBytes: number;
  capturedAt: string;
  previewUrl?: string;
  folderLabel: string;
}

