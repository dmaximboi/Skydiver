import type {
  FileMonitoringConfig,
  IndexedFileMetadata,
  NewFileDetectionEvent,
} from "../types/skydive";

const MONITORING_CONFIG_KEY = "skydive_file_monitoring_v1";
const NEW_FILE_EVENTS_KEY = "skydive_new_file_events_v1";

export const DEFAULT_MONITORING_CONFIG: FileMonitoringConfig = {
  enabled: true,
  notifyOnDownloads: true,
  notifyOnDocuments: true,
  notifyOnMedia: false,
  excludedFolders: [".git", "node_modules", "Android/data"],
  excludedExtensions: ["tmp", "part", "crdownload"],
  cloudAiDisclosureAccepted: false,
};

export function loadMonitoringConfig(): FileMonitoringConfig {
  try {
    const raw = localStorage.getItem(MONITORING_CONFIG_KEY);
    if (!raw) return DEFAULT_MONITORING_CONFIG;
    return { ...DEFAULT_MONITORING_CONFIG, ...(JSON.parse(raw) as Partial<FileMonitoringConfig>) };
  } catch {
    return DEFAULT_MONITORING_CONFIG;
  }
}

export function saveMonitoringConfig(config: FileMonitoringConfig): void {
  try {
    localStorage.setItem(MONITORING_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}

export function loadNewFileEvents(): NewFileDetectionEvent[] {
  try {
    const raw = localStorage.getItem(NEW_FILE_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as NewFileDetectionEvent[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNewFileEvents(events: NewFileDetectionEvent[]): void {
  try {
    localStorage.setItem(NEW_FILE_EVENTS_KEY, JSON.stringify(events.slice(0, 30)));
  } catch {
    // Ignore storage errors
  }
}

export function shouldNotifyForFile(
  file: IndexedFileMetadata,
  config: FileMonitoringConfig
): boolean {
  if (!config.enabled) return false;
  if (
    config.excludedExtensions.some(
      (ext) => ext.toLowerCase() === file.extension.toLowerCase()
    )
  ) {
    return false;
  }
  if (
    config.excludedFolders.some(
      (folder) =>
        folder &&
        file.sourceFolder.toLowerCase().includes(folder.toLowerCase())
    )
  ) {
    return false;
  }

  if (file.category === "downloads") return config.notifyOnDownloads;
  if (file.category === "documents") return config.notifyOnDocuments;
  if (
    file.category === "images" ||
    file.category === "videos" ||
    file.category === "audio"
  ) {
    return config.notifyOnMedia;
  }
  return true;
}

export function createNewFileEvent(
  file: IndexedFileMetadata
): NewFileDetectionEvent {
  return {
    id: `nfe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fileId: file.id,
    fileName: file.name,
    extension: file.extension,
    folder: file.sourceFolder,
    sizeBytes: file.sizeBytes,
    detectedAt: new Date().toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    }),
    dismissed: false,
  };
}
