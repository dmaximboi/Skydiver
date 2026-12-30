import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Battery,
  ChevronLeft,
  Circle,
  MapPin,
  X,
} from "lucide-react";
import type {
  ActionExecutionLog,
  AIProviderId,
  ArtifactEditSnapshot,
  ArtifactExtension,
  EyeState,
  FileMonitoringConfig,
  GoogleShortcutId,
  IndexedFileMetadata,
  LauncherScreen,
  ChatMessage,
  LiveTaskNotification,
  MusicTrack,
  NewFileDetectionEvent,
  PermittedFolderEntry,
  PlannedToolCall,
  SkyDiveArtifact,
  SkyDiveConversation,
  SkyDiveContact,
  SkyDiveNote,
  SkyDiveNotificationItem,
  SkyDiveSettings,
  SkyDiveTask,
  WallpaperId,
  LauncherLayoutId,
  WeatherData,
} from "./types/skydive";
import {
  DEFAULT_KEYPAD_LAYOUT,
  DEFAULT_SETTINGS,
  DEFAULT_WALLPAPER_FRAMING,
  INITIAL_CONVERSATIONS,
  INITIAL_NOTES,
  INITIAL_NOTIFICATIONS,
  INITIAL_TASKS,
  loadFromStorage,
  RECENT_MUSIC_TRACKS,
  saveToStorage,
  WALLPAPER_OPTIONS,
} from "./services/skydiveStore";
import { firstProviderWithKey, runAgent, type Turn } from "./services/aiService";
import { buildLauncherSystemPrompt } from "./services/aiTools";
import { runTool, TOOL_STATUS, type ToolContext } from "./services/agentTools";
import { saveImage, loadImage } from "./services/blobStore";
import { cleanReply } from "./services/text";
import { system } from "./services/system";
import { afterFiring, formatDue, isDue } from "./services/schedule";
import { VoiceMode } from "./components/VoiceMode";
import {
  startSpeechCapture,
  stopSpeaking,
  type SpeechRecognitionHandle,
} from "./services/speechManager";
import {
  buildArtifactUri,
  createArtifactRecord,
  exportArtifactFile,
  loadArtifactFolders,
  loadArtifactHistory,
  loadArtifacts,
  sanitizeFileName,
  sanitizeFolderName,
  saveArtifactFolders,
  saveArtifactHistory,
  saveArtifacts,
  shareArtifactFile,
} from "./services/ArtifactManager";
import {
  clearLiveFileHandles,
  indexBrowserFileList,
  indexDirectoryWithFileSystemAccess,
  loadIndexedFiles,
  loadPermittedFolders,
  mergeArtifactsIntoFileIndex,
  saveIndexedFiles,
  savePermittedFolders,
} from "./services/FileIndexService";
import {
  createNewFileEvent,
  loadMonitoringConfig,
  loadNewFileEvents,
  saveMonitoringConfig,
  saveNewFileEvents,
  shouldNotifyForFile,
} from "./services/FileMonitoringService";
import { SkyDiveHomeScreen } from "./components/home/SkyDiveHomeScreen";
import { MinimalFocusLauncher } from "./components/home/MinimalFocusLauncher";
import { HomeSwipePager, type HomePageId } from "./components/home/HomeSwipePager";
import { SmartScreen, BRIEFING_ID, BRIEFING_PROMPT } from "./components/screens/SmartScreen";
import { SmartRow } from "./components/home/SmartRow";
import { FocusGate } from "./components/FocusGate";
import { isPaused } from "./services/smart";
import { DiscoveryPage } from "./components/home/DiscoveryPage";
import { AllAppsPage } from "./components/home/AllAppsPage";
import { SkyDiveMenu } from "./components/home/SkyDiveMenu";
import { NotesScreen } from "./components/screens/NotesScreen";
import { TasksScreen } from "./components/screens/TasksScreen";
import { ConversationsScreen } from "./components/screens/ConversationsScreen";
import { GalleryScreen } from "./components/screens/GalleryScreen";
import { CallScreen } from "./components/screens/CallScreen";
import { MessageScreen } from "./components/screens/MessageScreen";
import { SettingsScreen } from "./components/screens/SettingsScreen";
import { ThemeScreen } from "./components/screens/ThemeScreen";
import {
  AppDrawerScreen,
  GoogleShortcutSheet,
} from "./components/screens/UtilityScreens";
import type { PhoneIntelTab } from "./components/intelligence/PhoneIntelligenceScreen";
import { SensorToolsDrawer } from "./components/DesktopCompanionPanel";
import { UpdateButton } from "./components/UpdateButton";
import { Onboarding } from "./components/Onboarding";
import { hasDevice, requestPermission, toIndexedFiles, toPhotos, useDevice } from "./services/device";
import { apiUrl } from "./services/apiUrl";
import { CameraScreen } from "./components/screens/CameraScreen";
import { Trackpad } from "./components/Trackpad";
import { SearchResults } from "./components/SearchResults";
import { searchPhone } from "./services/search";
import {
  clearNativeNotifications,
  composeNativeSms,
  dismissNativeNotification,
  dialNativeNumber,
  getInstalledDeviceApps,
  getNativeBatteryLevel,
  getNativeContacts,
  getNativeNotifications,
  hasNativeContactsPermission,
  hasNativeNotificationAccess,
  launchInstalledApp,
  openNativeIntent,
  requestNativeContactsPermission,
} from "./services/nativeBridge";

function formatShortTime(d = new Date()): string {
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function clamp(v: number, min = -1, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

// Heavy screens load only when first opened, so the launcher starts quickly.
const ArtifactStudioScreen = React.lazy(() => import("./components/studio/ArtifactStudioScreen").then((m) => ({ default: m.ArtifactStudioScreen })));
const PhoneIntelligenceScreen = React.lazy(() => import("./components/intelligence/PhoneIntelligenceScreen").then((m) => ({ default: m.PhoneIntelligenceScreen })));
const SkyDiveLandingPage = React.lazy(() => import("./components/landing/SkyDiveLandingPage").then((m) => ({ default: m.SkyDiveLandingPage })));

export default function App() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() =>
    typeof window !== "undefined"
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 390, height: 844 }
  );
  const [screen, setScreen] = useState<LauncherScreen>("home");
  const [batteryLevel, setBatteryLevel] = useState<number | null>(() => getNativeBatteryLevel());
  const [showStartup, setShowStartup] = useState(true);
  const [settingsInitialTab, setSettingsInitialTab] = useState<string>("general");
  const [homePage, setHomePage] = useState<HomePageId>("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [sensorToolsOpen, setSensorToolsOpen] = useState(false);
  const [showLanding, setShowLanding] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const isNativeApk = Boolean((window as { NativeLauncher?: unknown }).NativeLauncher);
    const params = new URLSearchParams(window.location.search);
    if (isNativeApk || params.get("view") === "launcher") return false;
    return true;
  });

  useEffect(() => {
    const timeout = window.setTimeout(() => setShowStartup(false), 500);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    const refreshBattery = () => setBatteryLevel(getNativeBatteryLevel());
    refreshBattery();
    const interval = window.setInterval(refreshBattery, 30000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const back = () => {
      setScreen("home");
      setHomePage("home");
      window.dispatchEvent(new Event("skydive-go-home"));
    };
    window.addEventListener("skydive-home", back);
    window.addEventListener("skydive-back", back);
    return () => {
      window.removeEventListener("skydive-back", back);
      window.removeEventListener("skydive-home", back);
    };
  }, []);

  const isLandscape = viewport.width > viewport.height && viewport.width >= 520;
  const isShortLandscape = isLandscape && viewport.height < 560;

  useEffect(() => {
    const updateSize = () =>
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", updateSize);
    window.addEventListener("orientationchange", updateSize);
    return () => {
      window.removeEventListener("resize", updateSize);
      window.removeEventListener("orientationchange", updateSize);
    };
  }, []);

  const [settings, setSettings] = useState<SkyDiveSettings>(() => {
    const loaded = loadFromStorage("settings", DEFAULT_SETTINGS);
    return {
      ...DEFAULT_SETTINGS,
      ...loaded,
      launcherLayout: loaded.launcherLayout ?? "minimal",
      keypadLayout: {
        ...DEFAULT_KEYPAD_LAYOUT,
        ...(loaded.keypadLayout ?? {}),
      },
      wallpaperFraming: {
        ...DEFAULT_WALLPAPER_FRAMING,
        ...(loaded.wallpaperFraming ?? {}),
      },
    };
  });
  const [quickNoteHtml, setQuickNoteHtml] = useState<string>(() =>
    loadFromStorage<string>("quickNote", "")
  );
  const [quickNoteText, setQuickNoteText] = useState<string>(() => {
    const raw = loadFromStorage<string>("quickNote", "");
    return raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  });
  const [notes, setNotes] = useState<SkyDiveNote[]>(() =>
    loadFromStorage("notes", INITIAL_NOTES)
  );
  const [tasks, setTasks] = useState<SkyDiveTask[]>(() =>
    loadFromStorage("tasks", INITIAL_TASKS)
  );
  const [conversations, setConversations] = useState<SkyDiveConversation[]>(() =>
    loadFromStorage("conversations", INITIAL_CONVERSATIONS)
  );
  const [notifications, setNotifications] = useState<SkyDiveNotificationItem[]>(() =>
    loadFromStorage("notifications", INITIAL_NOTIFICATIONS)
  );
  const [deviceContacts, setDeviceContacts] = useState<SkyDiveContact[]>(() => getNativeContacts());
  const [contactsAccessGranted, setContactsAccessGranted] = useState(() => hasNativeContactsPermission());

  useEffect(() => {
    const refreshContacts = () => {
      setContactsAccessGranted(hasNativeContactsPermission());
      setDeviceContacts(getNativeContacts());
    };
    window.addEventListener("skydive-contacts-changed", refreshContacts);
    refreshContacts();
    return () => window.removeEventListener("skydive-contacts-changed", refreshContacts);
  }, []);

  useEffect(() => {
    const refreshNotifications = () => {
      const nativeItems = hasNativeNotificationAccess() ? getNativeNotifications() : [];
      const next = nativeItems.map((item) => ({
        id: item.id,
        app: item.app,
        title: item.title || item.app,
        body: item.body,
        time: new Date(item.time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
        unread: item.unread,
      }));
      // Keep the same array when nothing changed, so the app does not re-render every 5 seconds.
      setNotifications((prev) => {
        const merged = [...prev.filter((n) => n.actionType === "ai"), ...next];
        return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
      });
    };
    refreshNotifications();
    const interval = window.setInterval(refreshNotifications, 5000);
    return () => window.clearInterval(interval);
  }, []);

  const [activeConvId, setActiveConvId] = useState<string>(
    () => conversations[0]?.id || `conv-${Date.now()}`
  );

  // Weather via location
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherModalOpen, setWeatherModalOpen] = useState(false);
  const [cityInput, setCityInput] = useState(settings.weatherCity || "");

  // Assistant eyes: cursor sensitivity + compensatory device-tilt stabilization
  const [eyeState, setEyeState] = useState<EyeState>("idle");
  const [cursorGaze, setCursorGaze] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [deviceTilt, setDeviceTilt] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const phoneFrameRef = useRef<HTMLDivElement | null>(null);

  // Compensate for phone tilt (phone tilts left => eyes look right to keep watching user)
  const effectiveGaze = {
    x: clamp(cursorGaze.x * 0.5 - deviceTilt.x * 0.95),
    y: clamp(cursorGaze.y * 0.5 - deviceTilt.y * 0.95),
  };

  // Inputs & Voice capture
  const [aiInput, setAiInput] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchListening, setIsSearchListening] = useState(false);
  const searchMicRef = useRef<SpeechRecognitionHandle | null>(null);
  const [submittedSearch, setSubmittedSearch] = useState<string | null>(null);

  // Deep-link screen params
  const [galleryQuery, setGalleryQuery] = useState("");
  const [callQuery, setCallQuery] = useState("");
  const [messageDraft, setMessageDraft] = useState<{
    recipient: string;
    body: string;
  }>({ recipient: "", body: "" });
  const [googleSheet, setGoogleSheet] = useState<GoogleShortcutId | null>(null);

  // Artifact Studio + Phone Intelligence state
  const [artifactFolders, setArtifactFolders] = useState<string[]>(() =>
    loadArtifactFolders()
  );
  const [artifacts, setArtifacts] = useState<SkyDiveArtifact[]>(() => loadArtifacts());
  const searchSources = React.useMemo(
    () => ({
      notes,
      tasks,
      files: artifacts.map((a) => ({ id: a.id, title: a.name.replace(/\.[^.]+$/, ""), extension: a.extension })),
      navigate: (target: LauncherScreen) => setScreen(target),
    }),
    [notes, tasks, artifacts]
  );
  const [activeArtifactId, setActiveArtifactId] = useState<string>(
    () => artifacts[0]?.id || ""
  );
  const [studioMode, setStudioMode] = useState<"editor" | "preview">("editor");
  const [artifactHistory, setArtifactHistory] = useState<ArtifactEditSnapshot[]>(() =>
    loadArtifactHistory()
  );

  const { status: deviceStatus, media: deviceMedia } = useDevice();
  const devicePhotos = React.useMemo(() => toPhotos(deviceMedia), [deviceMedia]);
  const devicePhotosRef = useRef(devicePhotos);
  devicePhotosRef.current = devicePhotos;

  // Android is the source of truth for what is allowed.
  useEffect(() => {
    if (!deviceStatus) return;
    const { camera, microphone, contacts, location } = deviceStatus;
    setSettings((prev) => ({ ...prev, permissions: { ...prev.permissions, camera, microphone, contacts, location } }));
    setContactsAccessGranted(contacts);
    setDeviceContacts(contacts ? getNativeContacts() : []);
  }, [deviceStatus]);

  const [externalIndexedFiles, setExternalIndexedFiles] = useState<
    IndexedFileMetadata[]
  >(() => loadIndexedFiles());
  const [permittedFolders, setPermittedFolders] = useState<PermittedFolderEntry[]>(
    () => loadPermittedFolders()
  );
  const [monitoringConfig, setMonitoringConfig] = useState<FileMonitoringConfig>(
    () => loadMonitoringConfig()
  );
  const [newFileEvents, setNewFileEvents] = useState<NewFileDetectionEvent[]>(
    () => loadNewFileEvents()
  );
  const [phoneIntelTab, setPhoneIntelTab] = useState<PhoneIntelTab>("explorer");
  const [phoneIntelQuery, setPhoneIntelQuery] = useState("");
  const [phoneIntelCategory, setPhoneIntelCategory] = useState("all");
  const [pendingSummarizeTarget, setPendingSummarizeTarget] = useState<{
    file: IndexedFileMetadata;
    question?: string;
  } | null>(null);

  const indexedFiles = React.useMemo(
    () => mergeArtifactsIntoFileIndex([...toIndexedFiles(deviceMedia), ...externalIndexedFiles], artifacts),
    [artifacts, externalIndexedFiles, deviceMedia]
  );

  // Live Task Notification & Media Playback
  const [liveTask, setLiveTask] = useState<LiveTaskNotification | null>(null);
  const cancelledTaskRef = useRef(false);
  const [executionLogs, setExecutionLogs] = useState<ActionExecutionLog[]>([]);
  const [activeTrack, setActiveTrack] = useState<MusicTrack | null>(null);
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);

  // Persist changes
  useEffect(() => saveToStorage("settings", settings), [settings]);
  useEffect(() => saveToStorage("quickNote", quickNoteHtml), [quickNoteHtml]);
  useEffect(() => saveToStorage("notes", notes), [notes]);
  useEffect(() => saveToStorage("tasks", tasks), [tasks]);
  useEffect(() => saveToStorage("conversations", conversations), [conversations]);
  useEffect(() => saveToStorage("notifications", notifications), [notifications]);
  useEffect(() => saveArtifacts(artifacts), [artifacts]);
  useEffect(() => saveArtifactFolders(artifactFolders), [artifactFolders]);
  useEffect(() => saveArtifactHistory(artifactHistory), [artifactHistory]);
  useEffect(() => saveIndexedFiles(externalIndexedFiles), [externalIndexedFiles]);
  useEffect(() => savePermittedFolders(permittedFolders), [permittedFolders]);
  useEffect(() => saveMonitoringConfig(monitoringConfig), [monitoringConfig]);
  useEffect(() => saveNewFileEvents(newFileEvents), [newFileEvents]);

  // Live clock
  useEffect(() => {
    const timer = setInterval(
      () => setNow((prev) => (Math.floor(Date.now() / 60000) === Math.floor(prev.getTime() / 60000) ? prev : new Date())),
      1000
    );
    return () => clearInterval(timer);
  }, []);

  // Fetch weather using coordinates or city
  const fetchWeatherByCoords = useCallback(async (lat: number, lon: number) => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const res = await fetch(apiUrl(`/api/weather?lat=${lat}&lon=${lon}`));
      const data = (await res.json()) as WeatherData & { error?: string };
      if (!res.ok) throw new Error(data.error || "Weather unavailable");
      setWeather(data);
    } catch (err) {
      setWeatherError(
        err instanceof Error ? err.message : "Failed to load weather."
      );
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  const fetchWeatherByCity = useCallback(async (city: string) => {
    const trimmed = city.trim();
    if (!trimmed) return;
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const res = await fetch(
        apiUrl(`/api/weather?city=${encodeURIComponent(trimmed)}`)
      );
      const data = (await res.json()) as WeatherData & { error?: string };
      if (!res.ok) throw new Error(data.error || "City weather unavailable");
      setWeather(data);
      setSettings((prev) => ({ ...prev, weatherCity: data.locationLabel }));
    } catch (err) {
      setWeatherError(
        err instanceof Error ? err.message : "Failed to load city weather."
      );
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  const requestDeviceWeather = useCallback(() => {
    if (!settings.permissions.location) {
      setWeatherError("Location permission is disabled in Settings.");
      return;
    }
    if (!("geolocation" in navigator)) {
      setWeatherError("Geolocation is not supported in this browser.");
      return;
    }
    setWeatherLoading(true);
    setWeatherError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setWeatherLoading(false);
        setWeatherError(
          "Location access blocked or unavailable. Enter a city below."
        );
      },
      { timeout: 6000 }
    );
  }, [fetchWeatherByCoords, settings.permissions.location]);

  // Initial location-based weather lookup
  useEffect(() => {
    if (settings.weatherCity) {
      fetchWeatherByCity(settings.weatherCity);
    } else if (settings.permissions.location && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude),
        () => {
          // Silent on initial mount if user hasn't granted location yet
        },
        { timeout: 5000 }
      );
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const triggerShake = useCallback(() => {
    setEyeState("shake");
    setTimeout(() => {
      setEyeState((prev) => (prev === "shake" ? "idle" : prev));
    }, 650);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!phoneFrameRef.current || eyeState === "shake" || settings.launcherLayout !== "classic" || screen !== "home") return;
    const rect = phoneFrameRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setCursorGaze({
      x: clamp(nx),
      y: clamp(ny),
    });
  };

  const appendLog = useCallback(
    (action: string, permissionChecked: string, allowed: boolean, detail: string) => {
      setExecutionLogs((prev) => [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: formatShortTime(),
          action,
          permissionChecked,
          allowed,
          detail,
        },
        ...prev,
      ]);
    },
    []
  );

  const ensureFolderRegistered = useCallback((folderPath: string) => {
    const clean = sanitizeFolderName(folderPath);
    setArtifactFolders((prev) =>
      prev.includes(clean) ? prev : [...prev, clean]
    );
  }, []);

  // Execute AI-planned tool calls safely through SkyDive permission gate
  const executePlannedTools = useCallback(
    async (
      toolCalls: PlannedToolCall[],
      background = false
    ): Promise<Array<{ name: string; summary: string }>> => {
      const show = (target: LauncherScreen) => {
        if (!background) setScreen(target);
      };
      const executed: Array<{ name: string; summary: string }> = [];

      for (let i = 0; i < toolCalls.length; i++) {
                const call = toolCalls[i];
        const args = call.arguments || {};
        const progress = Math.round(50 + ((i + 1) / toolCalls.length) * 45);

        if (call.name === "create_note") {
          const title = String(args.title || "Note");
          const content = String(args.content || "");
          const pinned = Boolean(args.pinned);
          setLiveTask((prev) =>
            prev
              ? {
                  ...prev,
                  status: "Running",
                  description: `Saving note "${title}"...`,
                  progress,
                }
              : null
          );
          setNotes((prev) => [
            {
              id: `note-${Date.now()}-${i}`,
              title,
              content,
              pinned,
              source: "ai",
              category: "Assistant",
              updatedAt: "Just now",
            },
            ...prev,
          ]);
          appendLog("create_note", "Local Storage", true, title);
          executed.push({ name: call.name, summary: `Saved note: ${title}` });
        } else if (call.name === "create_task") {
          const title = String(args.title || "New Task");
          const description = String(args.description || "");
          const dueLabel = String(args.dueLabel || "Tomorrow");
          setLiveTask((prev) =>
            prev
              ? {
                  ...prev,
                  status: "Running",
                  description: `Creating task "${title}"...`,
                  progress,
                }
              : null
          );
          setTasks((prev) => [
            {
              id: `task-${Date.now()}-${i}`,
              title,
              description,
              completed: false,
              dueLabel,
              source: "ai",
              createdAt: "Just now",
            },
            ...prev,
          ]);
          appendLog("create_task", "Local Storage", true, `${title} (${dueLabel})`);
          executed.push({ name: call.name, summary: `Added task: ${title}` });
        } else if (call.name === "complete_task") {
          const q = String(args.titleQuery || "").toLowerCase();
          setTasks((prev) =>
            prev.map((t) =>
              t.title.toLowerCase().includes(q) ? { ...t, completed: true } : t
            )
          );
          appendLog("complete_task", "Local Storage", true, q);
          executed.push({ name: call.name, summary: `Completed task matching "${q}"` });
        } else if (call.name === "open_camera") {
          if (!settings.permissions.camera) {
            setLiveTask((prev) =>
              prev
                ? {
                    ...prev,
                    status: "Waiting for permission",
                    error: "Camera permission is disabled in Settings > Permissions.",
                    progress: 70,
                  }
                : null
            );
            appendLog("open_camera", "CAMERA", false, "Permission denied");
            executed.push({ name: call.name, summary: "Camera blocked (permission)" });
          } else {
            setLiveTask((prev) =>
              prev
                ? { ...prev, status: "Running", description: "Opening camera...", progress }
                : null
            );
            show("camera");
            appendLog("open_camera", "CAMERA", true, "Opened SkyDive camera screen; Android may still request runtime permission");
            executed.push({ name: call.name, summary: "Opened Camera. The device permission prompt and live preview determine whether capture is available." });
          }
        } else if (call.name === "search_phone") {
          const q = String(args.query || "").trim();
          const found = searchPhone(q, searchSources, 20);
          if (!background) setAiSearch(q);
          const counts = found.reduce<Record<string, number>>((all, r) => ({ ...all, [r.type]: (all[r.type] || 0) + 1 }), {});
          // Only counts go back into the chat, so private matches are never sent to the AI provider.
          executed.push({
            name: call.name,
            summary: found.length
              ? `Found ${Object.entries(counts).map(([type, n]) => `${n} ${type.toLowerCase()}`).join(", ")} for "${q}". They are listed on your screen.`
              : `Nothing on this phone matched "${q}" in the places SkyDive is allowed to search.`,
          });
        } else if (call.name === "search_gallery") {
          const q = String(args.query || "");
          setGalleryQuery(q);
          show("gallery");
          const matches = devicePhotosRef.current.filter((p) =>
            `${p.title} ${p.dateLabel}`.toLowerCase().includes(q.toLowerCase())
          );
          appendLog("search_gallery", "READ_MEDIA_IMAGES", devicePhotosRef.current.length > 0, q || "All photos");
          executed.push({
            name: call.name,
            summary: !devicePhotosRef.current.length
              ? "No phone photos are available. Allow photo access in Settings > Permissions."
              : matches.length
                ? `Found ${matches.length} photo(s): ${matches.slice(0, 5).map((p) => p.title).join(", ")}.`
                : `No photo name or date matches "${q}". SkyDive cannot search what is inside pictures.`,
          });
        } else if (call.name === "draft_message") {
          const recipient = String(args.recipient || "");
          const body = String(args.body || "");
          setMessageDraft({ recipient, body });
          show("message");
          appendLog("draft_message", "LOCAL_MESSAGE_DRAFT", true, recipient || "Draft");
          executed.push({ name: call.name, summary: "Prepared a message draft. The recipient must be verified in the composer before opening the messaging app." });
        } else if (call.name === "call_contact") {
          const contactName = String(args.contactName || "").trim();
          setCallQuery(contactName);
          show("call");
          const matches = contactsAccessGranted && settings.permissions.contacts
            ? deviceContacts.filter((contact) => contact.name.toLowerCase().includes(contactName.toLowerCase()))
            : [];
          appendLog("call_contact", "READ_CONTACTS", contactsAccessGranted && settings.permissions.contacts && matches.length > 0, contactName);
          executed.push({
            name: call.name,
            summary: contactsAccessGranted && settings.permissions.contacts
              ? matches.length > 0 ? "Found a matching contact locally and opened Call. Review the number before dialling." : "No matching contact found. Call is open for manual number entry."
              : "Call is open, but contacts permission is not granted. You can grant it or enter a number manually.",
          });
        } else if (call.name === "play_music") {
          const query = String(args.query || "").toLowerCase();
          const track = RECENT_MUSIC_TRACKS.find((item) => item.title.toLowerCase().includes(query));
          if (!track) {
            appendLog("play_music", "MEDIA_CONTROL", false, "No user music tracks are available");
            executed.push({ name: call.name, summary: "No music tracks are available in SkyDive yet. Add a track from a supported music source first." });
          } else {
            setLiveTask((prev) => prev
              ? { ...prev, status: "Running", description: "Opening " + track.title + "...", progress }
              : null);
            setActiveTrack(track);
            setIsPlayingMusic(true);
            appendLog("play_music", "MEDIA_CONTROL", true, track.title);
            executed.push({ name: call.name, summary: "Selected " + track.title + "." });
          }
        } else if (call.name === "list_installed_apps") {
          const installed = getInstalledDeviceApps();
          const summary = installed.length
            ? installed.map((app) => app.label + " (" + app.packageName + ")").join(", ")
            : "No launcher-visible Android apps were returned. This may be a browser preview or package visibility is restricted.";
          appendLog("list_installed_apps", "PACKAGE_QUERY", true, installed.length + " launcher-visible apps");
          executed.push({ name: call.name, summary });
        } else if (call.name === "open_installed_app") {
          const packageName = String(args.packageName || "").trim();
          const installed = getInstalledDeviceApps();
          const app = installed.find((item) => item.packageName === packageName);
          const paused = isPaused(packageName);
          const opened = Boolean(app && !paused && launchInstalledApp(packageName));
          appendLog("open_installed_app", "PACKAGE_INTENT", opened, packageName || "missing package");
          executed.push({
            name: call.name,
            summary: opened
              ? "Opened " + app!.label + "."
              : paused
                ? "That app is paused by focus mode."
                : "Could not open that app. It is not in the installed-app list or Android refused the launch.",
          });
        } else if (call.name === "open_app") {
          const target = String(args.target || "").toLowerCase();
          if (
            target === "gmail" ||
            target === "calendar" ||
            target === "location" ||
            target === "playstore"
          ) {
            setGoogleSheet(target as GoogleShortcutId);
            appendLog("open_app", "PACKAGE_INTENT", false, target + " awaiting user confirmation");
            executed.push({ name: call.name, summary: "Prepared " + target + " launch. Confirm it in the launcher dialog." });
          } else if (
            target === "gallery" ||
            target === "notes" ||
            target === "conversations" ||
            target === "tasks" ||
            target === "call" ||
            target === "message" ||
            target === "settings"
          ) {
            show(target as LauncherScreen);
            appendLog("open_app", "INTERNAL_NAVIGATION", true, target);
            executed.push({ name: call.name, summary: "Opened SkyDive " + target + "." });
          } else {
            appendLog("open_app", "INTERNAL_NAVIGATION", false, target || "missing target");
            executed.push({ name: call.name, summary: "Unsupported or unavailable app target: " + (target || "empty target") + "." });
          }        } else if (call.name === "search_web") {
          const q = String(args.query || "");
          setSearchQuery(q);
          setSubmittedSearch(q);
          appendLog("search_web", "INTERNET", true, q);
          executed.push({ name: call.name, summary: `Prepared web search: "${q}"` });
        } else if (call.name === "create_document") {
          const title = String(args.title || "Document");
          const rawFmt = String(args.format || "docx").toLowerCase();
          const fmt = (
            ["docx", "pdf", "txt", "md", "html"].includes(rawFmt) ? rawFmt : "docx"
          ) as ArtifactExtension;
          const folder = String(args.folder || "Documents");
          const content = String(args.content || "");
          const created = createArtifactRecord({
            name: title,
            extension: fmt,
            folder,
            content,
            conversationId: activeConvId,
            origin: "skydive-ai",
          });
          setArtifacts((prev) => [created, ...prev]);
          ensureFolderRegistered(created.folder);
          setActiveArtifactId(created.id);
          setStudioMode("preview");
          show("artifactStudio");
          appendLog("create_document", "ARTIFACT_STUDIO", true, created.name);
          executed.push({
            name: call.name,
            summary: `Created ${created.name} in ${created.folder}`,
          });
        } else if (call.name === "create_spreadsheet") {
          const fileName = String(args.fileName || "Sheet.xlsx");
          const rawFmt = String(args.format || "xlsx").toLowerCase();
          const fmt: ArtifactExtension = rawFmt === "csv" ? "csv" : "xlsx";
          const folder = String(args.folder || "Spreadsheets");
          const content = String(args.csvRows || "Column A,Column B\nValue 1,Value 2");
          const created = createArtifactRecord({
            name: fileName,
            extension: fmt,
            folder,
            content,
            conversationId: activeConvId,
            origin: "skydive-ai",
          });
          setArtifacts((prev) => [created, ...prev]);
          ensureFolderRegistered(created.folder);
          setActiveArtifactId(created.id);
          setStudioMode("preview");
          show("artifactStudio");
          appendLog("create_spreadsheet", "ARTIFACT_STUDIO", true, created.name);
          executed.push({
            name: call.name,
            summary: `Created spreadsheet ${created.name}`,
          });
        } else if (call.name === "create_presentation") {
          const fileName = String(args.fileName || "Deck.pptx");
          const title = String(args.title || "Presentation");
          const folder = String(args.folder || "Presentations");
          const slidesMarkdown = String(
            args.slidesMarkdown || `# ${title}\n- Overview`
          );
          const created = createArtifactRecord({
            name: fileName,
            extension: "pptx",
            folder,
            content: slidesMarkdown,
            conversationId: activeConvId,
            origin: "skydive-ai",
          });
          setArtifacts((prev) => [created, ...prev]);
          ensureFolderRegistered(created.folder);
          setActiveArtifactId(created.id);
          setStudioMode("preview");
          show("artifactStudio");
          appendLog("create_presentation", "ARTIFACT_STUDIO", true, created.name);
          executed.push({
            name: call.name,
            summary: `Created presentation ${created.name}`,
          });
        } else if (call.name === "create_web_project") {
          const projectName = String(args.projectName || "WebApp");
          const targetFolder = `Web Projects/${projectName}`;
          const htmlArt = createArtifactRecord({
            name: "index.html",
            extension: "html",
            folder: targetFolder,
            content: String(args.html || "<h1>Hello World</h1>"),
            conversationId: activeConvId,
            origin: "skydive-ai",
          });
          const cssArt = createArtifactRecord({
            name: "styles.css",
            extension: "css",
            folder: targetFolder,
            content: String(args.css || "body { font-family: sans-serif; }"),
            conversationId: activeConvId,
            origin: "skydive-ai",
          });
          const jsArt = createArtifactRecord({
            name: "app.js",
            extension: "js",
            folder: targetFolder,
            content: String(args.js || ""),
            conversationId: activeConvId,
            origin: "skydive-ai",
          });
          setArtifacts((prev) => [htmlArt, cssArt, jsArt, ...prev]);
          ensureFolderRegistered(targetFolder);
          setActiveArtifactId(htmlArt.id);
          setStudioMode("preview");
          show("artifactStudio");
          appendLog("create_web_project", "ARTIFACT_STUDIO", true, projectName);
          executed.push({
            name: call.name,
            summary: `Created web project "${projectName}" (HTML/CSS/JS)`,
          });
        } else if (call.name === "create_file") {
          const fileName = String(args.fileName || "untitled.txt");
          const folder = String(args.folder || "Documents");
          const content = String(args.content || "");
          const created = createArtifactRecord({
            name: fileName,
            folder,
            content,
            conversationId: activeConvId,
            origin: "skydive-ai",
          });
          setArtifacts((prev) => [created, ...prev]);
          ensureFolderRegistered(created.folder);
          setActiveArtifactId(created.id);
          setStudioMode("editor");
          show("artifactStudio");
          appendLog("create_file", "ARTIFACT_STUDIO", true, created.name);
          executed.push({
            name: call.name,
            summary: `Created ${created.name}`,
          });
        } else if (call.name === "read_file") {
          const q = String(args.fileNameOrUri || "").toLowerCase();
          const match = artifacts.find(
            (a) => a.name.toLowerCase() === q || a.uri.toLowerCase() === q || a.name.toLowerCase().includes(q)
          );
          if (match) {
            setActiveArtifactId(match.id);
            setStudioMode("editor");
            show("artifactStudio");
          }
          appendLog("read_file", "ARTIFACT_STUDIO", Boolean(match), q);
          executed.push({
            name: call.name,
            summary: match ? `Opened ${match.name}` : `File "${q}" not found in Studio`,
          });
        } else if (call.name === "edit_file") {
          const q = String(args.fileNameOrUri || "").toLowerCase();
          const newContent = String(args.newContent || "");
          const changeSummary = String(args.changeSummary || "AI targeted update");
          const match = artifacts.find(
            (a) => a.name.toLowerCase() === q || a.uri.toLowerCase() === q || a.name.toLowerCase().includes(q)
          );
          if (match) {
            const snap: ArtifactEditSnapshot = {
              id: `snap-${Date.now()}`,
              artifactId: match.id,
              timestamp: formatShortTime(),
              summary: changeSummary,
              previousName: match.name,
              previousContent: match.content,
              previousStructuredData: match.structuredData,
            };
            setArtifactHistory((prev) => [snap, ...prev]);
            setArtifacts((prev) =>
              prev.map((a) =>
                a.id === match.id
                  ? {
                      ...a,
                      content: newContent,
                      sizeBytes: new Blob([newContent]).size,
                      updatedAt: `Today, ${formatShortTime()}`,
                    }
                  : a
              )
            );
            setActiveArtifactId(match.id);
            setStudioMode("editor");
            show("artifactStudio");
          }
          appendLog("edit_file", "ARTIFACT_STUDIO", Boolean(match), changeSummary);
          executed.push({
            name: call.name,
            summary: match ? `Updated ${match.name}: ${changeSummary}` : `Target "${q}" not found`,
          });
        } else if (call.name === "list_files") {
          show("artifactStudio");
          appendLog("list_files", "ARTIFACT_STUDIO", true, String(args.folder || "All"));
          executed.push({ name: call.name, summary: "Opened Artifact Studio Explorer" });
        } else if (call.name === "rename_file") {
          const q = String(args.currentNameOrUri || "").toLowerCase();
          const newName = String(args.newName || "");
          const match = artifacts.find(
            (a) => a.name.toLowerCase() === q || a.uri.toLowerCase() === q || a.name.toLowerCase().includes(q)
          );
          if (match && newName) {
            const { fileName, extension } = sanitizeFileName(newName, match.extension);
            setArtifacts((prev) =>
              prev.map((a) =>
                a.id === match.id
                  ? {
                      ...a,
                      name: fileName,
                      extension,
                      uri: buildArtifactUri(a.folder, fileName),
                      updatedAt: `Today, ${formatShortTime()}`,
                    }
                  : a
              )
            );
          }
          appendLog("rename_file", "ARTIFACT_STUDIO", Boolean(match), newName);
          executed.push({
            name: call.name,
            summary: match ? `Renamed ${match.name} -> ${newName}` : `File "${q}" not found`,
          });
        } else if (call.name === "preview_file") {
          const q = String(args.fileNameOrUri || "").toLowerCase();
          const match = artifacts.find(
            (a) => a.name.toLowerCase() === q || a.uri.toLowerCase() === q || a.name.toLowerCase().includes(q)
          );
          if (match) setActiveArtifactId(match.id);
          setStudioMode("preview");
          show("artifactStudio");
          appendLog("preview_file", "ARTIFACT_STUDIO", true, q);
          executed.push({ name: call.name, summary: `Previewing ${match?.name || q}` });
        } else if (call.name === "open_in_editor") {
          const q = String(args.fileNameOrUri || "").toLowerCase();
          const match = artifacts.find(
            (a) => a.name.toLowerCase() === q || a.uri.toLowerCase() === q || a.name.toLowerCase().includes(q)
          );
          if (match) setActiveArtifactId(match.id);
          setStudioMode("editor");
          show("artifactStudio");
          appendLog("open_in_editor", "ARTIFACT_STUDIO", true, q);
          executed.push({ name: call.name, summary: `Opened ${match?.name || q} in Monaco` });
        } else if (call.name === "export_file") {
          const q = String(args.fileNameOrUri || "").toLowerCase();
          const match = artifacts.find(
            (a) => a.name.toLowerCase() === q || a.uri.toLowerCase() === q || a.name.toLowerCase().includes(q)
          );
          if (match) {
            await exportArtifactFile(match);
          }
          appendLog("export_file", "ARTIFACT_STUDIO", Boolean(match), q);
          executed.push({
            name: call.name,
            summary: match ? `Exported ${match.name}` : `File "${q}" not found`,
          });
        } else if (call.name === "share_file") {
          const q = String(args.fileNameOrUri || "").toLowerCase();
          const match = artifacts.find(
            (a) => a.name.toLowerCase() === q || a.uri.toLowerCase() === q || a.name.toLowerCase().includes(q)
          );
          if (match) {
            await shareArtifactFile(match);
          }
          appendLog("share_file", "ACTION_SEND", Boolean(match), q);
          executed.push({
            name: call.name,
            summary: match ? `Triggered share for ${match.name}` : `File "${q}" not found`,
          });
        } else if (call.name === "search_files") {
          setPhoneIntelTab("explorer");
          setPhoneIntelQuery(String(args.query || ""));
          setPhoneIntelCategory(String(args.category || "all").toLowerCase());
          show("phoneIntelligence");
          appendLog("search_files", "SAF_METADATA_INDEX", true, String(args.query || "all"));
          executed.push({ name: call.name, summary: "Opened File Explorer" });
        } else if (call.name === "summarize_file") {
          const q = String(args.fileNameOrUri || "").toLowerCase();
          const match = indexedFiles.find(
            (f) => f.name.toLowerCase() === q || f.name.toLowerCase().includes(q)
          );
          setPhoneIntelTab("explorer");
          setPhoneIntelQuery(match ? match.name : q);
          if (match) {
            setPendingSummarizeTarget({
              file: match,
              question: typeof args.question === "string" ? args.question : undefined,
            });
          }
          show("phoneIntelligence");
          appendLog("summarize_file", "SAF_READ_ON_DEMAND", Boolean(match), q);
          executed.push({
            name: call.name,
            summary: match ? `Prepared summary for ${match.name}` : `Opened File Explorer for "${q}"`,
          });
        } else if (call.name === "get_storage_overview") {
          setPhoneIntelTab("storage");
          show("phoneIntelligence");
          appendLog("get_storage_overview", "STORAGE_STATS", true, "Opened storage view");
          executed.push({ name: call.name, summary: "Opened Storage & Memory Overview" });
        } else if (call.name === "list_new_files") {
          setPhoneIntelTab("awareness");
          show("phoneIntelligence");
          appendLog("list_new_files", "FILE_MONITOR", true, "Opened awareness monitor");
          executed.push({ name: call.name, summary: "Opened File Awareness Monitor" });
        } else if (call.name === "read_news") {
          setPhoneIntelTab("news");
          setPhoneIntelQuery(String(args.category || ""));
          show("phoneIntelligence");
          appendLog("read_news", "INTERNET_RSS", true, String(args.category || "all"));
          executed.push({ name: call.name, summary: "Opened News Reader" });
        } else if (call.name === "switch_theme_layout") {
          const layoutRaw = String(args.layout || "").toLowerCase();
          const nextLayout: LauncherLayoutId =
            layoutRaw === "classic" ? "classic" : "minimal";
          setSettings((prev) => ({ ...prev, launcherLayout: nextLayout }));
          show("home");
          setHomePage("home");
          appendLog("switch_theme_layout", "LAUNCHER_THEME", true, nextLayout);
          executed.push({
            name: call.name,
            summary: `Switched launcher to ${nextLayout === "minimal" ? "Minimal Focus" : "Classic Split"}`,
          });
        } else if (call.name === "change_wallpaper") {
          const wpId = String(args.wallpaperId || "") as WallpaperId;
          const match = WALLPAPER_OPTIONS.find((w) => w.id === wpId);
          if (match) {
            setSettings((prev) => ({ ...prev, wallpaperId: match.id }));
            appendLog("change_wallpaper", "LAUNCHER_THEME", true, match.name);
            executed.push({ name: call.name, summary: `Wallpaper set to ${match.name}` });
          } else {
            executed.push({ name: call.name, summary: `Unknown wallpaper "${wpId}"` });
          }
        } else if (call.name === "adjust_wallpaper_framing") {
          setSettings((prev) => {
            const cur = prev.wallpaperFraming ?? DEFAULT_WALLPAPER_FRAMING;
            return {
              ...prev,
              wallpaperFraming: {
                fit:
                  args.fit === "contain" || args.fit === "cover"
                    ? args.fit
                    : cur.fit,
                zoom:
                  typeof args.zoom === "number"
                    ? Math.max(0.6, Math.min(2.4, args.zoom))
                    : cur.zoom,
                posX:
                  typeof args.posX === "number"
                    ? Math.max(0, Math.min(100, args.posX))
                    : cur.posX,
                posY:
                  typeof args.posY === "number"
                    ? Math.max(0, Math.min(100, args.posY))
                    : cur.posY,
              },
            };
          });
          appendLog("adjust_wallpaper_framing", "LAUNCHER_THEME", true, "Updated framing");
          executed.push({ name: call.name, summary: "Adjusted wallpaper fit/zoom/position" });
        } else if (call.name === "adjust_keypad_layout") {
          setSettings((prev) => {
            const cur = prev.keypadLayout ?? DEFAULT_KEYPAD_LAYOUT;
            return {
              ...prev,
              keypadLayout: {
                keyHeightPx:
                  typeof args.keyHeightPx === "number"
                    ? Math.max(32, Math.min(60, Math.round(args.keyHeightPx)))
                    : cur.keyHeightPx,
                rowSpacingPx:
                  typeof args.rowSpacingPx === "number"
                    ? Math.max(0, Math.min(14, Math.round(args.rowSpacingPx)))
                    : cur.rowSpacingPx,
                keySpacingPx:
                  typeof args.keySpacingPx === "number"
                    ? Math.max(0, Math.min(8, Math.round(args.keySpacingPx)))
                    : cur.keySpacingPx,
                bottomPaddingPx:
                  typeof args.bottomPaddingPx === "number"
                    ? Math.max(4, Math.min(48, Math.round(args.bottomPaddingPx)))
                    : cur.bottomPaddingPx,
                fontSizePx:
                  typeof args.fontSizePx === "number"
                    ? Math.max(15, Math.min(26, Math.round(args.fontSizePx)))
                    : cur.fontSizePx,
              },
            };
          });
          appendLog("adjust_keypad_layout", "LAUNCHER_KEYPAD", true, "Updated keypad layout");
          executed.push({ name: call.name, summary: "Updated built-in keypad sizing" });
        } else if (call.name === "write_quick_note") {
          const raw = String(args.content || "").trim();
          const mode = String(args.mode || "append").toLowerCase();
          if (raw) {
            const htmlChunk = raw.startsWith("<")
              ? raw
              : raw
                  .split("\n")
                  .map(
                    (line) =>
                      `<p>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`
                  )
                  .join("");
            setQuickNoteHtml((prev) =>
              mode === "replace" ? htmlChunk : `${prev}${htmlChunk}`
            );
            setQuickNoteText((prev) =>
              mode === "replace" ? raw : `${prev}\n${raw}`.trim()
            );
          }
          appendLog("write_quick_note", "QUICK_NOTES", true, mode);
          executed.push({
            name: call.name,
            summary: mode === "replace" ? "Replaced Quick Notes content" : "Added to Quick Notes",
          });
        } else if (call.name === "navigate_screen") {
          const target = String(args.screen || "home") as LauncherScreen;
          const allowed: LauncherScreen[] = [
            "home",
            "conversations",
            "notes",
            "tasks",
            "gallery",
            "call",
            "message",
            "settings",
            "themeUI",
            "camera",
            "appDrawer",
            "artifactStudio",
            "phoneIntelligence",
          ];
          if (allowed.includes(target)) {
            if (target === "settings" && typeof args.settingsTab === "string") {
              setSettingsInitialTab(args.settingsTab);
            }
            show(target);
            appendLog("navigate_screen", "LAUNCHER_NAV", true, target);
            executed.push({ name: call.name, summary: `Opened ${target}` });
          }
        } else if (call.name === "clear_notifications") {
          const nativeCleared = clearNativeNotifications();
          setNotifications([]);
          appendLog("clear_notifications", "LOCAL_NOTIFICATION_HISTORY", true, nativeCleared ? "Native history cleared" : "Launcher list cleared");
          executed.push({ name: call.name, summary: "Cleared SkyDive's stored notification list. This does not dismiss notifications inside their source apps." });
        } else if (call.name === "toggle_setting") {
          const key = String(args.key || "");
          const val = String(args.value || "");
          const boolVal = val === "true" || val === "on" || val === "1";
          if (
            key === "showDots" ||
            key === "monochromeWallpaper" ||
            key === "voiceEnabled" ||
            key === "compactShortcuts"
          ) {
            setSettings((prev) => ({ ...prev, [key]: boolVal }));
            executed.push({ name: call.name, summary: `Set ${key} to ${boolVal}` });
          } else if (key === "timeFormat" && (val === "12h" || val === "24h")) {
            setSettings((prev) => ({ ...prev, timeFormat: val }));
            executed.push({ name: call.name, summary: `Clock format set to ${val}` });
          } else if (key === "tempUnit" && (val === "C" || val === "F")) {
            setSettings((prev) => ({ ...prev, tempUnit: val }));
            executed.push({ name: call.name, summary: `Temperature unit set to °${val}` });
          }
          appendLog("toggle_setting", "LAUNCHER_SETTINGS", true, `${key}=${val}`);
        }

        await new Promise((r) => setTimeout(r, 260));
      }

      return executed;
    },
    [
      activeConvId,
      appendLog,
      artifacts,
      ensureFolderRegistered,
      indexedFiles,
      settings.permissions.camera,
      settings.permissions.contacts,
    ]
  );

  // Live copies, so replies that finish later see current data.
  const live = useRef({ notes, tasks, artifacts, conversations, activeConvId, screen });
  live.current = { notes, tasks, artifacts, conversations, activeConvId, screen };
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const artifactsRef = useRef(artifacts);
  artifactsRef.current = artifacts;
  const toolsRef = useRef(executePlannedTools);
  toolsRef.current = executePlannedTools;

  // Several chats can be answered at once.
  const running = useRef(new Map<string, { cancelled: boolean }>());
  const [pending, setPending] = useState<Record<string, string>>({});
  const isAiBusy = Object.keys(pending).length > 0;
  const setStatus = (convId: string, status: string | null) =>
    setPending((prev) => {
      const next = { ...prev };
      if (status === null) delete next[convId];
      else next[convId] = status;
      return next;
    });

  const [photoRequest, setPhotoRequest] = useState<((url: string | null) => void) | null>(null);
  const takePhoto = () =>
    new Promise<string | null>((resolve) => {
      setSettings((prev) => ({ ...prev, permissions: { ...prev.permissions, camera: true } }));
      setPhotoRequest(() => (url: string | null) => {
        setPhotoRequest(null);
        resolve(url);
      });
    });

  const handleRunPrompt = async (
    rawText: string,
    targetConvId?: string,
    options: {
      images?: string[];
      files?: Array<{ name: string; text: string }>;
      voice?: boolean;
      background?: boolean;
      title?: string;
    } = {}
  ): Promise<string> => {
    const text = rawText.trim();
    if (!text && !options.images?.length && !options.files?.length) return "";

    let convId = targetConvId || live.current.activeConvId;
    // A busy chat does not block a new question; it goes to its own chat.
    if (running.current.has(convId)) {
      convId = `conv-${Date.now()}`;
      if (!targetConvId) setActiveConvId(convId);
    }
    const signal = { cancelled: false };
    running.current.set(convId, signal);
    setStatus(convId, "");
    setEyeState("thinking");

    const previous = live.current.conversations.find((c) => c.id === convId)?.messages ?? [];
    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: formatShortTime(),
      files: options.files?.length ? options.files : undefined,
    };
    const title = options.title || text.slice(0, 34) || options.files?.[0]?.name || "Picture";
    const append = (message: ChatMessage) =>
      setConversations((prev) => {
        const found = prev.find((c) => c.id === convId);
        const conv = found ?? { id: convId, title, provider: settings.aiProvider, updatedAt: "Just now", messages: [] };
        const updated = {
          ...conv,
          title: conv.messages.length ? conv.title : title,
          updatedAt: "Just now",
          messages: [...conv.messages, message],
        };
        return found ? prev.map((c) => (c.id === convId ? updated : c)) : [updated, ...prev];
      });
    // Shown before anything slow happens.
    append(userMessage);

    const watching = () =>
      !document.hidden && live.current.screen === "conversations" && live.current.activeConvId === convId;
    const executed: Array<{ name: string; summary: string }> = [];
    const shownImages: string[] = [];
    let reply = "";
    let failed = false;

    try {
      if (options.images?.length) {
        const ids = await Promise.all(options.images.map(saveImage));
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? { ...c, messages: c.messages.map((m) => (m.id === userMessage.id ? { ...m, images: ids } : m)) }
              : c
          )
        );
      }

      const withFiles = (m: ChatMessage) =>
        [m.content, ...(m.files ?? []).map((f) => `\n[Attached file: ${f.name}]\n${f.text.slice(0, 20000)}`)].join("");
      const history: Turn[] = previous.filter((m) => !m.error).map((m) => ({ role: m.role, content: withFiles(m) || "(picture)" }));
      // A follow-up question can still see the last pictures sent.
      const lastImages = options.images?.length
        ? options.images
        : (await Promise.all(([...previous].reverse().find((m) => m.role === "user" && m.images?.length)?.images ?? []).map(loadImage))).filter(Boolean);
      const turns: Turn[] = [...history, { role: "user", content: withFiles(userMessage), images: lastImages }];

      const seenUrls = new Set<string>(text.match(/https?:\/\/[^\s)]+/g) ?? []);
      const isBackground = () => Boolean(options.background) && !watching();
      const ctx: ToolContext = {
        notes: notesRef,
        tasks: tasksRef,
        artifacts: artifactsRef,
        setNotes,
        setTasks,
        setArtifacts,
        saveFile: (file, previousFile) => {
          setArtifacts((prev) => [file, ...prev.filter((a) => a.id !== file.id)]);
          ensureFolderRegistered(file.folder);
          if (previousFile) {
            setArtifactHistory((prev) => [
              {
                id: `snap-${Date.now()}-${file.id}`,
                artifactId: file.id,
                timestamp: formatShortTime(),
                summary: "AI update",
                previousName: previousFile.name,
                previousContent: previousFile.content,
                previousStructuredData: previousFile.structuredData,
              },
              ...prev,
            ]);
          }
        },
        seenUrls,
        shownImages,
        takePhoto,
        provider: firstProviderWithKey(settings.aiProvider),
        background: isBackground,
        openStudio: (artifactId) => {
          setActiveArtifactId(artifactId);
          setStudioMode("preview");
        },
      };

      const unfinished = live.current.tasks.filter((t) => !t.completed);
      const result = await runAgent({
        provider: firstProviderWithKey(settings.aiProvider),
        model: settings.aiModel,
        signal,
        turns,
        system: buildLauncherSystemPrompt({
          context: {
            userName: settings.userName,
            customInstructions: settings.customInstructions,
            pendingTasksCount: unfinished.length,
            notesCount: live.current.notes.length,
            notificationsSummary: notifications.filter((n) => n.actionType !== "ai").slice(0, 3).map((n) => `${n.app}: ${n.body}`).join("; "),
            artifactSummary: live.current.artifacts.slice(0, 40).map((a) => `${a.folder}/${a.name}`).join(", "),
            indexedFilesSummary: indexedFiles.slice(0, 14).map((f) => `${f.name} [${f.sourceFolder}]`).join(", "),
            quickNoteText,
            notesSummary: live.current.notes.slice(0, 12).map((n) => n.title).join(", "),
            tasksSummary: unfinished.slice(0, 8).map((t) => `${t.title} (${t.dueLabel})`).join(", "),
            activeTheme: settings.launcherLayout ?? "minimal",
            activeWallpaper: settings.wallpaperId,
          },
        }),
        execute: async (call) => {
          setStatus(convId, TOOL_STATUS[call.name] ?? "Working on it");
          const own = await runTool(call, ctx);
          if (own) {
            executed.push({ name: call.name, summary: own.output.split("\n")[0].slice(0, 120) });
            // Search results are material for the answer, not something to list under it.
            if (/^(web_search|read_web_page|get_news|find_images|list_|read_)/.test(call.name)) executed.pop();
            return own;
          }
          const done = await toolsRef.current([call], isBackground());
          executed.push(...done);
          return { output: done.map((d) => d.summary).join("\n") || "Done." };
        },
      });
      if (signal.cancelled) return "";
      reply = cleanReply(result.reply) || (executed.length ? executed.map((e) => e.summary).join(". ") : "Done.");
      if (!options.background && !options.voice && executed.some((e) => e.name === "write_files")) setScreen("artifactStudio");
    } catch (err) {
      failed = true;
      reply = err instanceof Error ? err.message : "Failed to complete request.";
    } finally {
      running.current.delete(convId);
      setStatus(convId, null);
      setEyeState("idle");
    }

    append({
      id: `a-${Date.now()}`,
      role: "assistant",
      content: reply,
      timestamp: formatShortTime(),
      error: failed || undefined,
      images: shownImages.length ? shownImages : undefined,
      toolsExecuted: executed.length ? executed : undefined,
    });

    if (!options.voice && !watching()) {
      system.notify(failed ? "SkyDive could not finish" : `SkyDive: ${title}`, reply, convId);
      setNotifications((prev) => [
        {
          id: `ai-${Date.now()}`,
          app: "SkyDive AI",
          title,
          body: reply.slice(0, 140),
          time: formatShortTime(),
          unread: true,
          actionType: "ai" as const,
          conversationId: convId,
        },
        ...prev,
      ].slice(0, 30));
    }
    return reply;
  };
  const runRef = useRef(handleRunPrompt);
  runRef.current = handleRunPrompt;

  const weatherRef = useRef(weather);
  weatherRef.current = weather;
  const withWeather = (prompt: string) => {
    const w = weatherRef.current;
    return w ? `${prompt}\nWeather now in ${w.locationLabel}: ${w.tempC}°C, ${w.condition}.` : prompt;
  };

  const setBriefing = (time: string | null) => {
    setTasks((prev) => {
      const rest = prev.filter((t) => t.id !== BRIEFING_ID);
      if (!time) {
        system.cancelAlarm(BRIEFING_ID);
        return rest;
      }
      const [hours, minutes] = time.split(":").map(Number);
      const due = new Date();
      due.setHours(hours, minutes, 0, 0);
      if (due.getTime() <= Date.now()) due.setDate(due.getDate() + 1);
      system.requestNotifications();
      return [
        {
          id: BRIEFING_ID,
          title: "Daily briefing",
          description: "Tasks, calendar, weather and news",
          completed: false,
          dueAt: due.getTime(),
          dueLabel: formatDue(due.getTime(), "daily"),
          repeat: "daily" as const,
          action: BRIEFING_PROMPT,
          source: "manual" as const,
          createdAt: new Date().toISOString(),
        },
        ...rest,
      ];
    });
  };

  const openConversation = (id: string) => {
    if (!id) return;
    setActiveConvId(id);
    setScreen("conversations");
    setNotifications((prev) => prev.filter((n) => n.conversationId !== id));
  };
  const openNotification = (item: SkyDiveNotificationItem): boolean => {
    if (item.actionType === "ai" && item.conversationId) {
      openConversation(item.conversationId);
      return true;
    }
    return false;
  };

  // Things shared from other apps, and taps on SkyDive's own notifications.
  const [shared, setShared] = useState<ReturnType<typeof system.takeShared>>(null);
  useEffect(() => {
    const check = () => {
      openConversation(system.takeOpenConversation());
      const incoming = system.takeShared();
      if (incoming) {
        setShared(incoming);
        setActiveConvId(`conv-${Date.now()}`);
        setScreen("conversations");
      }
    };
    check();
    window.addEventListener("skydive-intent", check);
    return () => window.removeEventListener("skydive-intent", check);
  }, []);

  // Scheduled tasks: the Android alarm alerts even when the app is closed; the work runs here.
  useEffect(() => {
    const tick = () => {
      const due = tasksRef.current.filter((t) => isDue(t));
      if (!due.length) return;
      const ids = new Set(due.map((t) => t.id));
      tasksRef.current = tasksRef.current.map((t) => (ids.has(t.id) ? afterFiring(t) : t));
      setTasks(tasksRef.current);
      for (const task of due) {
        if (task.action) {
          void runRef.current(task.id === BRIEFING_ID ? withWeather(task.action) : task.action, `conv-task-${task.id}-${Date.now()}`, { background: true, title: task.title });
        } else if (!system.available()) {
          setNotifications((prev) => [
            { id: `due-${task.id}-${Date.now()}`, app: "Tasks", title: task.title, body: "Due now", time: formatShortTime(), unread: true, actionType: "task" },
            ...prev,
          ]);
        }
      }
    };
    tick();
    const timer = window.setInterval(tick, 15000);
    window.addEventListener("skydive-alarm", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("skydive-alarm", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const alarms = useRef(new Map<string, number>());
  useEffect(() => {
    const wanted = new Map(tasks.filter((t) => !t.completed && t.dueAt && t.dueAt > Date.now()).map((t) => [t.id, t]));
    for (const id of alarms.current.keys()) {
      if (!wanted.has(id)) {
        system.cancelAlarm(id);
        alarms.current.delete(id);
      }
    }
    // Tasks finished or deleted before a restart still need their alarm cleared.
    for (const t of tasks) if (t.completed) system.cancelAlarm(t.id);
    for (const [id, t] of wanted) {
      if (alarms.current.get(id) === t.dueAt) continue;
      system.setAlarm(id, t.dueAt!, t.title, t.action ? "SkyDive is on it. Tap to see." : t.description || formatDue(t.dueAt!));
      alarms.current.set(id, t.dueAt!);
    }
  }, [tasks]);

  const [voiceOpen, setVoiceOpen] = useState(false);

  // Studio + Intelligence handlers
  const handleCreateFolder = (folderPath: string) => {
    ensureFolderRegistered(folderPath);
  };

  const handleDeleteFolder = (folderPath: string) => {
    const clean = sanitizeFolderName(folderPath);
    setArtifactFolders((prev) =>
      prev.filter((f) => f !== clean && !f.startsWith(`${clean}/`))
    );
  };

  const handleCreateArtifact = (params: {
    name: string;
    extension: ArtifactExtension;
    folder: string;
    content: string;
  }) => {
    const created = createArtifactRecord({ ...params, origin: "skydive-manual" });
    ensureFolderRegistered(created.folder);
    setArtifacts((prev) => [created, ...prev]);
    setActiveArtifactId(created.id);
  };

  const handleSaveArtifactContent = (
    id: string,
    nextContent: string,
    summary = "Manual edit"
  ) => {
    const current = artifacts.find((a) => a.id === id);
    if (!current || current.content === nextContent) return;
    const snap: ArtifactEditSnapshot = {
      id: `snap-${Date.now()}`,
      artifactId: id,
      timestamp: formatShortTime(),
      summary,
      previousName: current.name,
      previousContent: current.content,
      previousStructuredData: current.structuredData,
    };
    setArtifactHistory((prev) => [snap, ...prev]);
    setArtifacts((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              content: nextContent,
              sizeBytes: new Blob([nextContent]).size,
              updatedAt: `Today, ${formatShortTime()}`,
            }
          : a
      )
    );
  };

  const handleRenameArtifact = (id: string, nextName: string) => {
    setArtifacts((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        const { fileName, extension } = sanitizeFileName(nextName, a.extension);
        return {
          ...a,
          name: fileName,
          extension,
          uri: buildArtifactUri(a.folder, fileName),
          updatedAt: `Today, ${formatShortTime()}`,
        };
      })
    );
  };

  const handleDeleteArtifact = (id: string) => {
    setArtifacts((prev) => {
      const next = prev.filter((a) => a.id !== id);
      if (activeArtifactId === id) {
        setActiveArtifactId(next[0]?.id || "");
      }
      return next;
    });
  };

  const handleUndoLastEdit = (artifactId: string) => {
    const idx = artifactHistory.findIndex((h) => h.artifactId === artifactId);
    if (idx === -1) return;
    const snap = artifactHistory[idx];
    setArtifacts((prev) =>
      prev.map((a) =>
        a.id === artifactId
          ? {
              ...a,
              name: snap.previousName,
              content: snap.previousContent,
              structuredData: snap.previousStructuredData,
              sizeBytes: new Blob([snap.previousContent]).size,
              updatedAt: `Today, ${formatShortTime()}`,
            }
          : a
      )
    );
    setArtifactHistory((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAskAiEdit = async (artifact: SkyDiveArtifact, instruction: string) => {
    await handleRunPrompt(
      `Edit the Artifact Studio file "${artifact.name}" (${artifact.uri}). Current content:\n\`\`\`\n${artifact.content.slice(0, 6000)}\n\`\`\`\nRequested change: ${instruction}\nCall edit_file with the complete updated content and a concise changeSummary.`
    );
  };

  const registerIncomingFiles = useCallback(
    (incoming: IndexedFileMetadata[]) => {
      setExternalIndexedFiles((prev) => [...incoming, ...prev]);
      const notifiedEvents: NewFileDetectionEvent[] = [];
      const launcherAlerts: SkyDiveNotificationItem[] = [];

      for (const file of incoming.slice(0, 3)) {
        if (shouldNotifyForFile(file, monitoringConfig)) {
          const ev = createNewFileEvent(file);
          notifiedEvents.push(ev);
          launcherAlerts.push({
            id: `notif-file-${ev.id}`,
            app: "Files",
            title: "New file detected",
            body: `${file.name} (${file.sourceFolder})`,
            time: ev.detectedAt,
            unread: true,
            actionType: "new-file",
            fileId: file.id,
          });
        }
      }
      if (notifiedEvents.length > 0) {
        setNewFileEvents((prev) => [...notifiedEvents, ...prev]);
        setNotifications((prev) => [...launcherAlerts, ...prev]);
      }
    },
    [monitoringConfig]
  );

  const handleGrantFolderAccess = async () => {
    // Android WebView has no folder picker; ask for media access instead.
    if (hasDevice()) {
      requestPermission("photos");
      return;
    }
    try {
      const res = await indexDirectoryWithFileSystemAccess(
        monitoringConfig.excludedFolders,
        monitoringConfig.excludedExtensions
      );
      if (!res) {
        // Fallback: trigger standard input picker inside Awareness tab
        const input = document.createElement("input");
        input.type = "file";
        input.multiple = true;
        input.setAttribute("webkitdirectory", "");
        input.onchange = () => {
          if (input.files && input.files.length > 0) {
            handleBrowserFilesPicked(input.files);
          }
        };
        input.click();
        return;
      }
      setPermittedFolders((prev) => [res.folder, ...prev]);
      registerIncomingFiles(res.files);
    } catch {
      // User cancelled picker
    }
  };

  const handleBrowserFilesPicked = (list: FileList) => {
    const res = indexBrowserFileList(
      list,
      monitoringConfig.excludedFolders,
      monitoringConfig.excludedExtensions
    );
    setPermittedFolders((prev) => [res.folder, ...prev]);
    registerIncomingFiles(res.files);
  };

  /** Asked from the home screen: stay put and notify when the answer is ready. */
  const askInBackground = (text: string) => {
    const id = `conv-${Date.now()}`;
    setActiveConvId(id);
    if (!system.canNotify()) system.requestNotifications();
    void runRef.current(text, id, { background: true });
  };

  const handleHomeAiSubmit = (value?: string) => {
    const prompt = (typeof value === "string" ? value : aiInput).trim();
    if (!prompt) return;
    setAiInput("");
    if (!system.canNotify()) system.requestNotifications();
    void handleRunPrompt(prompt, undefined, { background: true });
  };

  const toggleAiMic = () => {
    stopSpeaking();
    setSettings((prev) => ({ ...prev, permissions: { ...prev.permissions, microphone: true } }));
    setVoiceOpen(true);
  };

  const toggleSearchMic = () => {
    if (isSearchListening) {
      searchMicRef.current?.stop();
      setIsSearchListening(false);
      return;
    }
    setIsSearchListening(true);
    searchMicRef.current = startSpeechCapture({
      onTranscript: (text) => setSearchQuery(text),
      onError: () => setIsSearchListening(false),
      onEnd: () => setIsSearchListening(false),
    });
  };

  const handleCreateNewConversation = () => {
    const id = `conv-${Date.now()}`;
    const newConv: SkyDiveConversation = {
      id,
      title: "New Conversation",
      provider: settings.aiProvider,
      updatedAt: "Just now",
      messages: [],
    };
    setConversations((prev) => [newConv, ...prev]);
    setActiveConvId(id);
  };

  const [trackpadOn, setTrackpadOn] = useState(false);
  const [aiSearch, setAiSearch] = useState("");
  useEffect(() => {
    const open = () => {
      (document.activeElement as HTMLElement | null)?.blur?.();
      setTrackpadOn(true);
    };
    window.addEventListener("skydive-trackpad", open);
    return () => window.removeEventListener("skydive-trackpad", open);
  }, []);

  const handleNavigate = (target: LauncherScreen) => {
    if (target === "gallery") setGalleryQuery("");
    if (target === "call") setCallQuery("");
    if (target === "settings") setSettingsInitialTab("general");
    if (target === "phoneIntelligence") {
      setPhoneIntelQuery("");
      setPhoneIntelCategory("all");
    }
    setScreen(target);
  };

  const pendingTasksCount = tasks.filter((t) => !t.completed).length;

  const activeWp = WALLPAPER_OPTIONS.find((w) => w.id === settings.wallpaperId);
  const launcherLayout = settings.launcherLayout ?? "minimal";
  const isMinimalHomeActive =
    screen === "home" && homePage === "home" && launcherLayout === "minimal";
  const isHomeCanvasActive = screen === "home" && homePage === "home";
  const isSplitHome =
    isHomeCanvasActive &&
    launcherLayout === "classic" &&
    settings.wallpaperId === "dot-split" &&
    settings.themeMode === "split";
  const isDarkStatus =
    isMinimalHomeActive ||
    screen === "call" ||
    screen === "message" ||
    screen === "camera" ||
    (isHomeCanvasActive &&
      ((activeWp && activeWp.id !== "dot-split" && activeWp.tone === "dark") ||
        (settings.wallpaperId === "dot-split" && settings.themeMode === "dark")));

  const activeConversation = conversations.find((c) => c.id === activeConvId);
  const latestAssistantReply = activeConversation
    ? [...activeConversation.messages].reverse().find((m) => m.role === "assistant") ??
      null
    : null;

  if (showLanding) {
    return (
      <React.Suspense fallback={null}>
      <SkyDiveLandingPage
        onLaunchPreview={() => {
          setShowLanding(false);
          setScreen("home");
          setHomePage("home");
        }}
      />
      </React.Suspense>
    );
  }

  return (
    <div
      ref={phoneFrameRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setCursorGaze({ x: 0, y: 0 })}
      className={`relative w-full h-[100dvh] overflow-hidden flex flex-col ${window.NativeLauncher ? "skydive-lite" : ""} ${
        isMinimalHomeActive ? "bg-[#0A0A0A]" : "bg-[#F5F5F5]"
      }`}
    >
      {/* Status strip for the browser preview only; the phone has its own. */}
      {window.NativeLauncher && <div className="h-2 shrink-0" />}
      {!window.NativeLauncher && <div
        className={`relative z-30 flex items-center justify-end px-4 md:px-7 pt-1.5 pb-1 text-[11px] font-semibold shrink-0 select-none ${
          isMinimalHomeActive
            ? "bg-[#0A0A0A]/90 text-[#FFFFFF]"
            : isDarkStatus
              ? "bg-[#171717] text-[#FFFFFF]"
              : isSplitHome
                ? "bg-transparent text-[#171717]"
                : "bg-[#FFFFFF] text-[#171717]"
        }`}
      >
        {isSplitHome && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 flex"
          >
            <div
              className={`h-full bg-[#F5F5F5] ${
                isLandscape ? "w-[67%]" : "w-[calc(50%+min(17vw,132.6px))]"
              }`}
            />
            <div className="w-px h-full bg-[#A3A3A3]/45" />
            <div className="flex-1 h-full bg-[#171717]" />
          </div>
        )}

        <div
          className={`flex items-center gap-1.5 ${
            isSplitHome || isDarkStatus ? "text-[#FFFFFF]" : "text-[#171717]"
          }`}
        >
          {batteryLevel !== null && <span className="font-mono-tabular text-[10.5px]">{batteryLevel}%</span>}
          <Battery className="w-4 h-4" />
        </div>
      </div>}

      {/* Active Launcher Screen Viewport */}
      <div
        className="relative flex-1 min-h-0 overflow-hidden"
      >
        {screen === "home" && launcherLayout === "minimal" && (
          homePage === "apps" ? (
            <AllAppsPage
              onGoHome={() => setHomePage("home")}
              onNavigate={handleNavigate}
              onOpenPhoneIntelTab={(tab) => {
                setPhoneIntelTab(tab);
                setScreen("phoneIntelligence");
              }}
              onOpenSensorTools={() => setSensorToolsOpen(true)}
              counts={{
                notes: notes.length,
                tasksPending: pendingTasksCount,
                conversations: conversations.length,
                photos: devicePhotos.length,
                artifacts: artifacts.length,
                indexedFiles: indexedFiles.length,
              }}
            />
          ) : (
            <MinimalFocusLauncher
              discovery={
                <DiscoveryPage
              isActive={true}
              userName={settings.userName}
              weather={weather}
              tempUnit={settings.tempUnit}
              pendingTasksCount={pendingTasksCount}
              notifications={notifications}
              artifacts={artifacts}
              onGoHome={() => window.dispatchEvent(new Event("skydive-go-home"))}
              onNavigate={handleNavigate}
              onOpenArtifact={(artifactId) => {
                setActiveArtifactId(artifactId);
                setStudioMode("editor");
                setScreen("artifactStudio");
              }}
              onRunAiPrompt={(prompt) => {
                const id = `conv-${Date.now()}`;
                setActiveConvId(id);
                setScreen("conversations");
                void handleRunPrompt(prompt, id);
              }}
              onOpenWeatherModal={() => setWeatherModalOpen(true)}
              isAiBusy={isAiBusy}
            />
              }
              onAskInBackground={askInBackground}
              smartRow={<SmartRow onOpenSmart={() => setScreen("smart")} />}
              searchSources={searchSources}
              now={now}
              settings={settings}
              weather={weather}
              onOpenWeatherModal={() => setWeatherModalOpen(true)}
              notifications={notifications}
              onDismissNotification={(id) => {
                dismissNativeNotification(id);
                setNotifications((prev) => prev.filter((n) => n.id !== id));
              }}
              onClearNotifications={() => {
                clearNativeNotifications();
                setNotifications([]);
              }}
              onSelectNotification={(item) => {
                if (openNotification(item)) return;
                if (item.actionType === "new-file") {
                  setPhoneIntelTab("awareness");
                  setScreen("phoneIntelligence");
                  return;
                }
                setMessageDraft({
                  recipient: item.app,
                  body: `Regarding "${item.body}": `,
                });
                setScreen("message");
              }}
              onAiSubmit={handleHomeAiSubmit}
              onToggleAiMic={toggleAiMic}
              isAiListening={voiceOpen}
              isAiBusy={isAiBusy}
              latestReply={latestAssistantReply}
              liveTask={liveTask}
              onDismissLiveTask={() => setLiveTask(null)}
              quickNoteHtml={quickNoteHtml}
              onQuickNoteChange={({ html, text }) => {
                setQuickNoteHtml(html);
                setQuickNoteText(text);
              }}
              onSendNoteToAI={(text) => {
                handleRunPrompt(
                  `Here is my Quick Note:\n"""\n${text}\n"""\nHelp me act on this, summarize it, or turn any actionable items into tasks.`
                );
              }}
              onSaveQuickNoteToNotes={({ html, text }) => {
                const firstLine = text.split("\n")[0]?.slice(0, 40) || "Quick Note";
                setNotes((prev) => [
                  {
                    id: `note-${Date.now()}`,
                    title: firstLine,
                    content: text,
                    htmlContent: html,
                    pinned: false,
                    source: "manual",
                    category: "Quick Notes",
                    updatedAt: "Just now",
                  },
                  ...prev,
                ]);
              }}
              onNavigate={handleNavigate}
              onOpenKeyboardSettings={() => {
                setSettingsInitialTab("keyboard");
                setScreen("settings");
              }}
              onOpenGoogleShortcut={(id) => setGoogleSheet(id)}
              onOpenMenu={() => setMenuOpen(true)}
              onOpenAllApps={() => setHomePage("apps")}
              onToggleClockFormat={() =>
                setSettings((prev) => ({
                  ...prev,
                  timeFormat: prev.timeFormat === "12h" ? "24h" : "12h",
                }))
              }
              counts={{
                notes: notes.length,
                tasksPending: pendingTasksCount,
                artifacts: artifacts.length,
              }}
            />
          )
        )}

        {screen === "home" && launcherLayout === "classic" && (
          <HomeSwipePager
            activePage={homePage}
            onChangePage={setHomePage}
            onDarkIndicator={
              Boolean(activeWp && activeWp.id !== "dot-split" && activeWp.tone === "dark") ||
              (settings.wallpaperId === "dot-split" && settings.themeMode === "dark")
            }
            discoveryNode={
              <DiscoveryPage
                isActive={homePage === "discovery"}
                userName={settings.userName}
                weather={weather}
                tempUnit={settings.tempUnit}
                pendingTasksCount={pendingTasksCount}
                notifications={notifications}
                artifacts={artifacts}
                onGoHome={() => setHomePage("home")}
                onNavigate={handleNavigate}
                onOpenArtifact={(artifactId) => {
                  setActiveArtifactId(artifactId);
                  setStudioMode("editor");
                  setScreen("artifactStudio");
                }}
                onRunAiPrompt={(prompt) => {
                  setScreen("conversations");
                  handleRunPrompt(prompt);
                }}
                onOpenWeatherModal={() => setWeatherModalOpen(true)}
                isAiBusy={isAiBusy}
              />
            }
            homeNode={
              <SkyDiveHomeScreen
                now={now}
                isLandscape={isLandscape}
                isShortLandscape={isShortLandscape}
                settings={settings}
                weather={weather}
                weatherLoading={weatherLoading}
                onOpenWeatherModal={() => setWeatherModalOpen(true)}
                eyeState={eyeState}
                gaze={effectiveGaze}
                aiInput={aiInput}
                onAiInputChange={setAiInput}
                onAiSubmit={handleHomeAiSubmit}
                onToggleAiMic={toggleAiMic}
                isAiListening={voiceOpen}
                isAiBusy={isAiBusy}
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                onSearchSubmit={(q) => setSubmittedSearch(q)}
                onToggleSearchMic={toggleSearchMic}
                isSearchListening={isSearchListening}
                notifications={notifications}
                onDismissNotification={(id) =>
                  setNotifications((prev) => prev.filter((n) => n.id !== id))
                }
                onSelectNotification={(item) => {
                  if (openNotification(item)) return;
                  if (item.actionType === "new-file") {
                    setPhoneIntelTab("awareness");
                    setScreen("phoneIntelligence");
                    return;
                  }
                  setMessageDraft({
                    recipient: item.app,
                    body: `Regarding "${item.body}": `,
                  });
                  setScreen("message");
                }}
                liveTask={liveTask}
                onDismissLiveTask={() => setLiveTask(null)}
                onCancelLiveTask={() => {
                  running.current.forEach((signal) => (signal.cancelled = true));
                  setEyeState("idle");
                  setLiveTask((prev) =>
                    prev ? { ...prev, status: "Cancelled", progress: 100 } : null
                  );
                }}
                activeTrack={activeTrack}
                isPlayingMusic={isPlayingMusic}
                onToggleMusic={() => setIsPlayingMusic((p) => !p)}
                onCloseMusic={() => {
                  setActiveTrack(null);
                  setIsPlayingMusic(false);
                }}
                counts={{
                  notes: notes.length,
                  tasksPending: pendingTasksCount,
                  conversations: conversations.length,
                  photos: devicePhotos.length,
                }}
                onNavigate={handleNavigate}
                artifacts={artifacts}
                onOpenArtifactScreen={(artifactId) => {
                  if (artifactId) setActiveArtifactId(artifactId);
                  setStudioMode("editor");
                  setScreen("artifactStudio");
                }}
                onOpenMenu={() => setMenuOpen(true)}
                onOpenSensorTools={() => setSensorToolsOpen(true)}
                onToggleClockFormat={() =>
                  setSettings((prev) => ({
                    ...prev,
                    timeFormat: prev.timeFormat === "12h" ? "24h" : "12h",
                  }))
                }
                onOpenGoogleShortcut={(id) => setGoogleSheet(id)}
                onEyesInteract={() => setScreen("conversations")}
              />
            }
            appsNode={
              <AllAppsPage
                onGoHome={() => setHomePage("home")}
                onNavigate={handleNavigate}
                                onOpenPhoneIntelTab={(tab) => {
                  setPhoneIntelTab(tab);
                  setScreen("phoneIntelligence");
                }}
                onOpenSensorTools={() => setSensorToolsOpen(true)}
                counts={{
                  notes: notes.length,
                  tasksPending: pendingTasksCount,
                  conversations: conversations.length,
                  photos: devicePhotos.length,
                  artifacts: artifacts.length,
                  indexedFiles: indexedFiles.length,
                }}
              />
            }
          />
        )}

        {screen === "themeUI" && (
          <ThemeScreen
            settings={settings}
            onUpdate={setSettings}
            onBack={() => setScreen("home")}
          />
        )}

        {screen === "notes" && (
          <NotesScreen
            notes={notes}
            microphonePermitted={settings.permissions.microphone}
            onEnableMicrophone={() => setSettings((prev) => ({ ...prev, permissions: { ...prev.permissions, microphone: true } }))}
            onBack={() => setScreen("home")}
            onAddNote={(n) =>
              setNotes((prev) => [
                { ...n, id: `note-${Date.now()}`, updatedAt: "Just now" },
                ...prev,
              ])
            }
            onUpdateNote={(id, updates) =>
              setNotes((prev) =>
                prev.map((n) => (n.id === id ? { ...n, ...updates } : n))
              )
            }
            onDeleteNote={(id) =>
              setNotes((prev) => prev.filter((n) => n.id !== id))
            }
            onSendToAI={(note) => {
              setScreen("conversations");
              handleRunPrompt(
                `Help me work with my saved note "${note.title}":\n${note.content}`
              );
            }}
            onConvertToTask={(note) => {
              setTasks((prev) => [
                {
                  id: `task-${Date.now()}`,
                  title: note.title,
                  description: note.content.slice(0, 140),
                  completed: false,
                  dueLabel: "Today",
                  source: "manual",
                  createdAt: "Just now",
                },
                ...prev,
              ]);
              setScreen("tasks");
            }}
          />
        )}

        {screen === "tasks" && (
          <TasksScreen
            tasks={tasks}
            onBack={() => setScreen("home")}
            onAddTask={(t) =>
              setTasks((prev) => [
                { ...t, id: `task-${Date.now()}`, createdAt: "Just now" },
                ...prev,
              ])
            }
            onToggleTask={(id) =>
              setTasks((prev) =>
                prev.map((t) =>
                  t.id === id ? { ...t, completed: !t.completed } : t
                )
              )
            }
            onDeleteTask={(id) =>
              setTasks((prev) => prev.filter((t) => t.id !== id))
            }
          />
        )}

        {screen === "conversations" && (
          <ConversationsScreen
            conversations={conversations}
            activeId={activeConvId}
            activeProvider={settings.aiProvider}
            onSelectConversation={setActiveConvId}
            onNewConversation={handleCreateNewConversation}
            onDeleteConversation={(id) =>
              setConversations((prev) => prev.filter((c) => c.id !== id))
            }
            onSwitchProvider={(p: AIProviderId) =>
              setSettings((prev) => ({ ...prev, aiProvider: p }))
            }
            onSendMessage={(convId, text, images, files) => void handleRunPrompt(text, convId, { images, files })}
            onStop={(convId) => {
              const signal = running.current.get(convId);
              if (signal) signal.cancelled = true;
              running.current.delete(convId);
              setStatus(convId, null);
            }}
            pending={pending}
            shared={shared}
            onSharedUsed={() => setShared(null)}
            onReported={(convId, messageId) =>
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === convId
                    ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, reported: true, content: "", images: undefined, toolsExecuted: undefined } : m)) }
                    : c
                )
              )
            }
            onBack={() => setScreen("home")}
          />
        )}

        {screen === "smart" && (
          <SmartScreen
            tasks={tasks}
            provider={firstProviderWithKey(settings.aiProvider)}
            onSetBriefing={setBriefing}
            onBriefNow={() => {
              const id = `conv-${Date.now()}`;
              setActiveConvId(id);
              setScreen("conversations");
              void handleRunPrompt(withWeather(BRIEFING_PROMPT), id, { title: "Daily briefing" });
            }}
            onBack={() => setScreen("home")}
          />
        )}

        {screen === "gallery" && (
          <GalleryScreen
            photos={devicePhotos}
            initialQuery={galleryQuery}
            onBack={() => setScreen("home")}
          />
        )}

        {screen === "call" && (
          <CallScreen
            contacts={settings.permissions.contacts && contactsAccessGranted ? deviceContacts : []}
            contactsPermitted={settings.permissions.contacts && contactsAccessGranted}
            initialQuery={callQuery}
            onGrantPermission={() => {
              setSettings((prev) => ({ ...prev, permissions: { ...prev.permissions, contacts: true } }));
              requestNativeContactsPermission();
            }}
            onDial={(number) => dialNativeNumber(number)}
            onBack={() => setScreen("home")}
          />
        )}

        {screen === "message" && (
          <MessageScreen
            contacts={settings.permissions.contacts && contactsAccessGranted ? deviceContacts : []}
            onRequestContacts={() => {
              setSettings((prev) => ({ ...prev, permissions: { ...prev.permissions, contacts: true } }));
              requestNativeContactsPermission();
            }}
            initialRecipient={messageDraft.recipient}
            initialBody={messageDraft.body}
            onDispatch={(channel, recipient, body) => {
              if (channel === "sms") return composeNativeSms(recipient, body);
              if (channel === "whatsapp") {
                const number = recipient.replace(/[^0-9]/g, "");
                return number ? openNativeIntent("https://wa.me/" + number + "?text=" + encodeURIComponent(body)) : false;
              }
              return openNativeIntent("mailto:" + encodeURIComponent(recipient) + "?body=" + encodeURIComponent(body));
            }}
            onBack={() => setScreen("home")}
          />
        )}

        {screen === "settings" && (
          <SettingsScreen
            settings={settings}
            initialTab={settingsInitialTab}
            onUpdate={setSettings}
            onBack={() => setScreen("home")}
          />
        )}

        {screen === "camera" && (
          <CameraScreen
            permitted={settings.permissions.camera}
            onGrant={() =>
              setSettings((prev) => ({
                ...prev,
                permissions: { ...prev.permissions, camera: true },
              }))
            }
            onBack={() => setScreen("home")}
          />
        )}

        {screen === "appDrawer" && (
          <AppDrawerScreen
            onNavigate={handleNavigate}
            onBack={() => setScreen("home")}
          />
        )}

        {screen === "artifactStudio" && (
          <React.Suspense fallback={<p className="p-6 text-center text-sm">Loading…</p>}>
          <ArtifactStudioScreen
            artifacts={artifacts}
            folders={artifactFolders}
            activeArtifactId={activeArtifactId}
            history={artifactHistory}
            initialMode={studioMode}
            onSelectArtifact={setActiveArtifactId}
            onCreateFolder={handleCreateFolder}
            onDeleteFolder={handleDeleteFolder}
            onCreateArtifact={handleCreateArtifact}
            onSaveContent={handleSaveArtifactContent}
            onRenameArtifact={handleRenameArtifact}
            onDeleteArtifact={handleDeleteArtifact}
            onUndoLastEdit={handleUndoLastEdit}
            onAskAiEdit={handleAskAiEdit}
            isAiBusy={isAiBusy}
            onBack={() => setScreen("home")}
          />
          </React.Suspense>
        )}

        {screen === "phoneIntelligence" && (
          <React.Suspense fallback={<p className="p-6 text-center text-sm">Loading…</p>}>
          <PhoneIntelligenceScreen
            initialTab={phoneIntelTab}
            initialQuery={phoneIntelQuery}
            initialCategory={phoneIntelCategory}
            pendingSummarizeTarget={pendingSummarizeTarget}
            onClearPendingSummarize={() => setPendingSummarizeTarget(null)}
            indexedFiles={indexedFiles}
            artifacts={artifacts}
            folders={
              deviceMedia.length
                ? [
                    {
                      id: "device-media",
                      label: "Phone media (photos, videos, audio)",
                      pathUri: "device:media",
                      mode: "browser-picker" as const,
                      grantedAt: "Allowed in Android",
                      fileCount: deviceMedia.length,
                      lastScannedAt: "just now",
                    },
                    ...permittedFolders,
                  ]
                : permittedFolders
            }
            monitoringConfig={monitoringConfig}
            newFileEvents={newFileEvents}
            onGrantFolderAccess={handleGrantFolderAccess}
            onBrowserFilesPicked={handleBrowserFilesPicked}
            onRemoveFolder={(id) =>
              setPermittedFolders((prev) => prev.filter((f) => f.id !== id))
            }
            onUpdateMonitoringConfig={setMonitoringConfig}
            onClearMetadataIndex={() => {
              clearLiveFileHandles();
              setExternalIndexedFiles([]);
              setNewFileEvents([]);
            }}
            onClearSkyDiveCache={() => {
              clearLiveFileHandles();
              setExternalIndexedFiles([]);
              setNewFileEvents([]);
              setArtifactHistory([]);
            }}
            onEventAction={(ev, action) => {
              if (action === "dismiss") {
                setNewFileEvents((prev) =>
                  prev.map((x) => (x.id === ev.id ? { ...x, dismissed: true } : x))
                );
                return;
              }
              const target = indexedFiles.find((f) => f.id === ev.fileId);
              if (!target) return;
              if (action === "summarize") {
                setPhoneIntelTab("explorer");
                setPhoneIntelQuery(target.name);
                setPendingSummarizeTarget({ file: target });
              } else if (action === "open") {
                if (target.artifactId) {
                  setActiveArtifactId(target.artifactId);
                  setScreen("artifactStudio");
                } else {
                  setPhoneIntelTab("explorer");
                  setPhoneIntelQuery(target.name);
                }
              } else if (action === "ask") {
                setScreen("conversations");
                handleRunPrompt(
                  `Tell me how to handle the newly detected file "${target.name}" (${target.uri}).`
                );
              }
            }}
            onSaveFileSummary={(fileId, summary) => {
              setExternalIndexedFiles((prev) =>
                prev.map((f) =>
                  f.id === fileId
                    ? { ...f, summaryText: summary, summarizedAt: formatShortTime() }
                    : f
                )
              );
            }}
            onOpenArtifactInStudio={(artifactId) => {
              setActiveArtifactId(artifactId);
              setStudioMode("editor");
              setScreen("artifactStudio");
            }}
            onAskAiAboutFile={(file) => {
              setScreen("conversations");
              handleRunPrompt(
                `Help me work with "${file.name}" located in ${file.sourceFolder} (${file.extension.toUpperCase()}).`
              );
            }}
            onBack={() => setScreen("home")}
          />
          </React.Suspense>
        )}

        {photoRequest && (
          <div className="absolute inset-0 z-[80]">
            <CameraScreen
              permitted={true}
              onGrant={() => undefined}
              onBack={() => photoRequest(null)}
              onCapture={(url) => photoRequest(url)}
            />
          </div>
        )}

        {voiceOpen && (
          <VoiceMode
            rate={settings.voiceRate}
            volume={settings.voiceVolume}
            ask={(text) => handleRunPrompt(text, undefined, { voice: true })}
            onOpenChat={() => {
              setVoiceOpen(false);
              setScreen("conversations");
            }}
            onClose={() => setVoiceOpen(false)}
          />
        )}

        {/* Overlays */}
        <SkyDiveMenu
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          onNavigate={handleNavigate}
          onOpenLanding={() => setShowLanding(true)}
        />

        <SensorToolsDrawer
          open={sensorToolsOpen}
          onClose={() => setSensorToolsOpen(false)}
          eyeState={eyeState}
          deviceTilt={deviceTilt}
          liveTask={liveTask}
          executionLogs={executionLogs}
          onSetTilt={(x, y) => setDeviceTilt({ x, y })}
          onShakePhone={triggerShake}
          onRunPrompt={(cmd) => {
            setScreen("home");
            handleRunPrompt(cmd);
          }}
          isBusy={isAiBusy}
        />

        <GoogleShortcutSheet
          shortcut={googleSheet}
          searchQuery={submittedSearch}
          onClose={() => {
            setGoogleSheet(null);
            setSubmittedSearch(null);
          }}
        />

        {/* Location Weather Modal */}
        {weatherModalOpen && (
          <div
            className="absolute inset-0 z-50 bg-[#000000]/55 flex items-end md:items-center justify-center p-3"
            onClick={() => setWeatherModalOpen(false)}
          >
            <div
              className="w-full max-w-[420px] rounded-3xl bg-[#FFFFFF] text-[#171717] border border-[#E5E5E5] p-5 space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-bold">Location Weather</h2>
                  <p className="text-[11px] text-[#A3A3A3]">
                    {weather
                      ? `${weather.locationLabel} · ${weather.tempC}°C (${weather.condition})`
                      : "Enable device location or enter a city"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWeatherModalOpen(false)}
                  aria-label="Close weather modal"
                  className="w-8 h-8 rounded-full bg-[#F5F5F5] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-[#F5F5F5] border border-[#E5E5E5] px-3.5 py-2">
                <span className="text-[12.5px] font-semibold">
                  Temperature Unit
                </span>
                <div className="flex rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] p-0.5">
                  {(["C", "F"] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({ ...prev, tempUnit: unit }))
                      }
                      className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold ${
                        settings.tempUnit === unit
                          ? "bg-[#171717] text-[#FFFFFF]"
                          : "text-[#262626]"
                      }`}
                    >
                      °{unit}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={requestDeviceWeather}
                className="w-full py-2.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[12.5px] font-semibold flex items-center justify-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5" />
                Use Device Location (GPS)
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  fetchWeatherByCity(cityInput);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder="Or enter city (e.g. Lagos, London)..."
                  className="flex-1 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[12.5px] focus:outline-none focus:border-[#171717]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-[#262626] text-[#FFFFFF] text-[12px] font-semibold"
                >
                  Set
                </button>
              </form>

              {weatherError && (
                <p className="text-[11.5px] text-[#262626]">{weatherError}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Minimal Android System Navigation Gesture Bar (on sub-screens) */}
      {screen !== "home" && !window.NativeLauncher && (
        <div className="bg-[#171717] text-[#FFFFFF] border-t border-[#262626] px-8 py-2 flex items-center justify-around shrink-0">
          <button
            type="button"
            onClick={() => setScreen("home")}
            aria-label="Android Back"
            className="p-1.5 text-[#A3A3A3] hover:text-[#FFFFFF]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setScreen("home")}
            aria-label="Android Home"
            className="p-1.5 text-[#FFFFFF]"
          >
            <Circle className="w-3.5 h-3.5 fill-current" />
          </button>
          <button
            type="button"
            onClick={() => setScreen("appDrawer")}
            aria-label="Open App Drawer"
            className="px-2 py-1 text-[11px] font-semibold text-[#A3A3A3] hover:text-[#FFFFFF]"
          >
            Apps
          </button>
        </div>
      )}
      <UpdateButton variant="banner" />
      <FocusGate />
      <Onboarding name={settings.userName} onDone={(userName) => setSettings((prev) => ({ ...prev, userName }))} />
      {showStartup && (
        <div className="fixed inset-0 z-[100] bg-[#090909] text-white flex flex-col items-center justify-center px-6 py-10 animate-in fade-in duration-300">
          <div className="w-16 h-16 rounded-[22px] border border-white/20 bg-white text-black flex items-center justify-center text-[30px] font-black shadow-2xl">S</div>
          <h1 className="mt-5 text-[25px] font-semibold tracking-[0.18em]">SKYDIVE</h1>
          <p className="mt-2 text-[11px] text-white/55 tracking-[0.2em] uppercase">Your phone. One intelligent space.</p>
          <div className="grid grid-cols-2 gap-3 w-full max-w-[340px] mt-10">
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3">
              <div className="h-16 rounded-xl bg-gradient-to-br from-white/25 to-white/5 p-2 flex flex-col justify-between"><span className="text-[8px]">Good afternoon</span><span className="text-[17px] font-semibold">12:28</span></div>
              <p className="mt-2 text-[11px] font-semibold">Home launcher</p>
              <p className="text-[9px] text-white/45">Your apps and quick actions</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3">
              <div className="h-16 rounded-xl bg-white/10 p-2 grid grid-cols-2 gap-1"><span className="rounded bg-white/20"/><span className="rounded bg-white/10"/><span className="rounded bg-white/10"/><span className="rounded bg-white/20"/></div>
              <p className="mt-2 text-[11px] font-semibold">Gallery</p>
              <p className="text-[9px] text-white/45">Your selected media</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3">
              <div className="h-16 rounded-xl bg-white/10 p-2 flex flex-col gap-1"><span className="h-2 w-2/3 rounded bg-white/40"/><span className="h-2 w-full rounded bg-white/15"/><span className="h-2 w-4/5 rounded bg-white/15"/></div>
              <p className="mt-2 text-[11px] font-semibold">Artifact Studio</p>
              <p className="text-[9px] text-white/45">Create and manage files</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3">
              <div className="h-16 rounded-xl bg-white/10 p-2 flex items-center justify-center"><span className="w-9 h-9 rounded-full border border-white/50 flex items-center justify-center text-lg">◉</span></div>
              <p className="mt-2 text-[11px] font-semibold">AI voice</p>
              <p className="text-[9px] text-white/45">Speak, listen and respond</p>
            </div>
          </div>
          <div className="mt-10 w-36 h-1 rounded-full bg-white/15 overflow-hidden"><div className="h-full w-1/2 rounded-full bg-white animate-pulse"/></div>
          <p className="mt-3 text-[10px] text-white/40">Preparing your launcher…</p>
        </div>
      )}
      {aiSearch && (
        <div className="fixed inset-0 z-[90] bg-[#0A0A0A] text-white flex flex-col p-3">
          <div className="flex items-center justify-between pb-2">
            <p className="text-[14px] font-semibold truncate">Results for “{aiSearch}”</p>
            <button type="button" onClick={() => setAiSearch("")} className="px-3 py-1.5 rounded-full bg-white/10 text-[12px]">Close</button>
          </div>
          <div className="flex-1 overflow-y-auto skydive-scroll">
            <SearchResults results={searchPhone(aiSearch, searchSources, 20)} onPick={() => setAiSearch("")} />
          </div>
        </div>
      )}
      {trackpadOn && <Trackpad onClose={() => setTrackpadOn(false)} />}
    </div>
  );
}
