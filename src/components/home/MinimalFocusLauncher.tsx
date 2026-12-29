import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  AudioLines,
  Bell,
  Camera,
  Check,
  Compass,
  FolderCode,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Menu,
  Mic,
  MicOff,
  NotebookPen,
  Palette,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  ChatMessage,
  GoogleShortcutId,
  LauncherScreen,
  LiveTaskNotification,
  SkyDiveNotificationItem,
  SkyDiveSettings,
  WeatherData,
} from "../../types/skydive";
import {
  DEFAULT_WALLPAPER_FRAMING,
  WALLPAPER_OPTIONS,
} from "../../services/skydiveStore";
import { BottomRightDotPattern, TopLeftDotPattern } from "./DotPatterns";
import { BuiltInKeypad } from "./BuiltInKeypad";
import {
  TipTapQuickNote,
  type TipTapQuickNoteHandle,
} from "./TipTapQuickNote";
import { BrandLogo } from "../common/BrandLogo";
import { searchPhone, type SearchSources } from "../../services/search";
import { SearchResults } from "../SearchResults";
import { NotificationNotice } from "../NotificationNotice";

export type MinimalPanelId = "ai" | "home" | "notes";

interface MinimalFocusLauncherProps {
  now: Date;
  settings: SkyDiveSettings;
  weather: WeatherData | null;
  onOpenWeatherModal: () => void;
  notifications: SkyDiveNotificationItem[];
  onDismissNotification: (id: string) => void;
  onSelectNotification: (item: SkyDiveNotificationItem) => void;
  onClearNotifications: () => void;
  aiInput: string;
  onAiInputChange: (val: string) => void;
  onAiSubmit: () => void;
  onToggleAiMic: () => void;
  isAiListening: boolean;
  isAiBusy: boolean;
  latestReply: ChatMessage | null;
  liveTask: LiveTaskNotification | null;
  onDismissLiveTask: () => void;
  quickNoteHtml: string;
  onQuickNoteChange: (payload: { html: string; text: string }) => void;
  onSendNoteToAI: (text: string) => void;
  onSaveQuickNoteToNotes: (payload: { html: string; text: string }) => void;
  onNavigate: (screen: LauncherScreen) => void;
  onOpenKeyboardSettings?: () => void;
  onOpenGoogleShortcut: (id: GoogleShortcutId) => void;
  onOpenMenu: () => void;
  onOpenAllApps: () => void;
  onOpenDiscovery: () => void;
  onToggleClockFormat: () => void;
  searchSources: SearchSources;
  counts: {
    notes: number;
    tasksPending: number;
    artifacts: number;
  };
}

const PANELS: MinimalPanelId[] = ["ai", "home", "notes"];

export const MinimalFocusLauncher: React.FC<MinimalFocusLauncherProps> = ({
  now,
  settings,
  weather,
  onOpenWeatherModal,
  notifications,
  onDismissNotification,
  onSelectNotification,
  onClearNotifications,
  aiInput,
  onAiInputChange,
  onAiSubmit,
  onToggleAiMic,
  isAiListening,
  isAiBusy,
  latestReply,
  liveTask,
  onDismissLiveTask,
  quickNoteHtml,
  onQuickNoteChange,
  onSendNoteToAI,
  onSaveQuickNoteToNotes,
  onNavigate,
  onOpenKeyboardSettings,
  onOpenGoogleShortcut,
  onOpenMenu,
  onOpenAllApps,
  onOpenDiscovery,
  onToggleClockFormat,
  counts,
  searchSources,
}) => {
  const [activePanel, setActivePanel] = useState<MinimalPanelId>("home");
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickNotePlainText, setQuickNotePlainText] = useState("");
  const quickNoteRef = useRef<TipTapQuickNoteHandle | null>(null);
  const aiInputRef = useRef<HTMLInputElement | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  // Horizontal swipe gesture tracking
  const dragStartX = useRef<number | null>(null);
  const dragStartY = useRef<number | null>(null);
  const isHorizontalDrag = useRef(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);

  // Sync external AI writes into the TipTap editor cleanly
  useEffect(() => {
    if (!quickNoteRef.current) return;
    if (quickNoteHtml !== quickNoteRef.current.getHTML()) {
      quickNoteRef.current.setContent(quickNoteHtml);
    }
  }, [quickNoteHtml]);

  const activeIndex = PANELS.indexOf(activePanel);

  // Wallpaper selection: use selected image wallpaper, or calm dark monochrome art-deco / obsidian gradient fallback for dot-split
  const activeWp = useMemo(
    () => WALLPAPER_OPTIONS.find((w) => w.id === settings.wallpaperId),
    [settings]
  );

  const wallpaperUrl = useMemo(() => {
    if (activeWp?.imageUrl) return activeWp.imageUrl;
    // Default serene dark architectural backdrop when dot-split is active in Minimal Focus mode
    return "/assets/aistudio/image_1cbc76e9.png";
  }, [activeWp]);

  const timeString = useMemo(() => {
    const raw = now.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
      hour12: settings.timeFormat === "12h",
    });
    return raw.toLowerCase();
  }, [now, settings.timeFormat]);

  const dateString = useMemo(() => {
    const weekday = now.toLocaleDateString([], { weekday: "long" });
    const day = now.getDate();
    const month = now.toLocaleDateString([], { month: "long" });
    return `${weekday} ${day} ${month}`;
  }, [now]);

  const tempDisplay = useMemo(() => {
    if (!weather) return null;
    const val =
      settings.tempUnit === "F"
        ? Math.round((weather.tempC * 9) / 5 + 32)
        : Math.round(weather.tempC);
    return `${val}°${settings.tempUnit}`;
  }, [weather, settings.tempUnit]);

  const unreadCount = notifications.filter((n) => n.unread).length;
  const totalNotifCount = notifications.length;
  const hasUnreadMessages = notifications.some(
    (n) =>
      n.unread &&
      (n.app.toLowerCase().includes("whatsapp") ||
        n.app.toLowerCase().includes("message") ||
        n.app.toLowerCase().includes("gmail"))
  );

  const swallowClick = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swallowClick.current = false;
    const target = e.target as HTMLElement;
    if (
      target.closest(
        "input, textarea, select, [contenteditable='true'], [data-no-swipe='true']"
      )
    ) {
      return;
    }
    dragStartX.current = e.clientX;
    dragStartY.current = e.clientY;
    isHorizontalDrag.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null || dragStartY.current === null) return;
    const dx = e.clientX - dragStartX.current;
    const dy = e.clientY - dragStartY.current;

    if (!isHorizontalDrag.current) {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        isHorizontalDrag.current = true;
        swallowClick.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      } else if (Math.abs(dy) > 14) {
        dragStartX.current = null;
        dragStartY.current = null;
        return;
      } else {
        return;
      }
    }

    const resistance =
      (activeIndex === 0 && dx > 0) ||
      (activeIndex === PANELS.length - 1 && dx < 0)
        ? 0.25
        : 1;
    setDragOffsetPx(dx * resistance);
  };

  const handlePointerUp = () => {
    if (dragStartX.current === null) return;
    const dx = dragOffsetPx;
    dragStartX.current = null;
    dragStartY.current = null;
    isHorizontalDrag.current = false;
    setDragOffsetPx(0);

    if (dx < -55 && activeIndex < PANELS.length - 1) {
      setActivePanel(PANELS[activeIndex + 1]);
    } else if (dx > 55 && activeIndex > 0) {
      setActivePanel(PANELS[activeIndex - 1]);
    }
  };

  const handleShareNote = async () => {
    const text = (quickNoteRef.current?.getText() || quickNotePlainText).trim();
    if (!text) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Quick Note", text });
        setShareFeedback("Shared");
      } else {
        await navigator.clipboard.writeText(text);
        setShareFeedback("Copied");
      }
    } catch {
      setShareFeedback("Copied");
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // Ignore clipboard failure
      }
    }
    setTimeout(() => setShareFeedback(null), 1800);
  };

  const handleSaveToNotes = () => {
    const text = (quickNoteRef.current?.getText() || quickNotePlainText).trim();
    const html = quickNoteRef.current?.getHTML() || quickNoteHtml;
    if (!text) return;
    onSaveQuickNoteToNotes({ html, text });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleSendCurrentNoteToAI = (text: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    onSendNoteToAI(cleaned);
    setActivePanel("ai");
  };

  const coreApps: Array<{
    id: string;
    label: string;
    hasAlert?: boolean;
    subtitle?: string;
    action: () => void;
  }> = [
    { id: "phone", label: "Phone", action: () => onNavigate("call") },
    {
      id: "messages",
      label: "Messages",
      hasAlert: hasUnreadMessages,
      subtitle: hasUnreadMessages ? `${unreadCount} unread` : undefined,
      action: () => onNavigate("message"),
    },
    {
      id: "chrome",
      label: "Chrome",
      action: () => {
        if (!window.NativeLauncher?.launchPackage?.("com.android.chrome")) window.open("https://www.google.com", "_blank");
      },
    },
    { id: "camera", label: "Camera", action: () => onNavigate("camera") },
    {
      id: "studio",
      label: "Studio",
      subtitle: counts.artifacts > 0 ? `${counts.artifacts}` : undefined,
      action: () => onNavigate("artifactStudio"),
    },
  ];

  const searching = Boolean(quickSearch.trim());
  const results = useMemo(() => searchPhone(quickSearch, searchSources), [quickSearch, searchSources]);
  const askAi = () => {
    onAiInputChange(quickSearch.trim());
    setQuickSearch("");
    setActivePanel("ai");
  };

  const handleKeypadChar = (ch: string) => {
    if (activePanel === "ai") {
      const el = aiInputRef.current;
      if (el && el.selectionStart !== null && el.selectionEnd !== null) {
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const next = aiInput.slice(0, start) + ch + aiInput.slice(end);
        onAiInputChange(next);
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start + ch.length, start + ch.length);
        });
      } else {
        onAiInputChange(aiInput + ch);
      }
    } else if (activePanel === "notes") {
      quickNoteRef.current?.insertText(ch);
    } else {
      setQuickSearch((prev) => prev + ch);
    }
  };

  const handleKeypadBackspace = () => {
    if (activePanel === "ai") {
      const el = aiInputRef.current;
      if (el && el.selectionStart !== null && el.selectionEnd !== null) {
        const start = el.selectionStart;
        const end = el.selectionEnd;
        if (start !== end) {
          const next = aiInput.slice(0, start) + aiInput.slice(end);
          onAiInputChange(next);
          requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start, start);
          });
        } else if (start > 0) {
          const next = aiInput.slice(0, start - 1) + aiInput.slice(end);
          onAiInputChange(next);
          requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start - 1, start - 1);
          });
        }
      } else {
        onAiInputChange(aiInput.slice(0, -1));
      }
    } else if (activePanel === "notes") {
      quickNoteRef.current?.deleteBack();
    } else {
      setQuickSearch((prev) => prev.slice(0, -1));
    }
  };

  const handleKeypadMoveCursor = (delta: number) => {
    if (activePanel === "ai") {
      const el = aiInputRef.current;
      if (!el) return;
      el.focus();
      const cur = el.selectionStart ?? aiInput.length;
      const next = Math.max(0, Math.min(aiInput.length, cur + delta));
      el.setSelectionRange(next, next);
    } else if (activePanel === "notes") {
      quickNoteRef.current?.moveCursor(delta);
    }
  };

  const handleKeypadEnter = () => {
    if (activePanel === "ai") {
      if (aiInput.trim()) onAiSubmit();
    } else if (activePanel === "notes") {
      quickNoteRef.current?.insertNewline();
    } else if (quickSearch.trim()) {
      if (results.length > 0) {
        setQuickSearch("");
        results[0].open();
      } else {
        askAi();
      }
    }
  };

  const framing = settings.wallpaperFraming ?? DEFAULT_WALLPAPER_FRAMING;

  const isDragging = dragOffsetPx !== 0;

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#0A0A0A] text-[#FFFFFF] select-none flex flex-col"
      onPointerDown={handlePointerDown}
      onClickCapture={(e) => {
        if (!swallowClick.current) return;
        swallowClick.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{ touchAction: "pan-y" }}
    >
      {/* Full-bleed dark frosted monochrome backdrop respecting user wallpaper framing */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#0A0A0A]">
        {settings.wallpaperId === "dot-split" && settings.themeMode === "dark" ? (
          <div className="w-full h-full bg-[#111111]" />
        ) : (
          <img
            src={wallpaperUrl}
            alt=""
            style={{
              objectFit: framing.fit,
              objectPosition: `${framing.posX}% ${framing.posY}%`,
              transform: `scale(${framing.zoom})`,
              transformOrigin: `${framing.posX}% ${framing.posY}%`,
            }}
            className={`w-full h-full transition-all duration-300 ${
              settings.monochromeWallpaper
                ? "grayscale contrast-105 brightness-75"
                : "brightness-75"
            }`}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#000000]/72 via-[#0A0A0A]/56 to-[#000000]/82 backdrop-blur-[1.5px]" />
        {settings.showDots && (
          <>
            <TopLeftDotPattern color="#FFFFFF" />
            <BottomRightDotPattern color="#FFFFFF" />
          </>
        )}
      </div>

      {/* 3-Panel Horizontal Swipe Track: [AI Assistant | Home | Quick Notes] */}
      <div className="relative z-10 flex-1 min-h-0 overflow-hidden">
        <div
          className={`flex w-[300%] h-full ${
            isDragging ? "" : "transition-transform duration-300 ease-out"
          }`}
          style={{
            transform: `translate3d(calc(-${activeIndex * 33.333333}% + ${dragOffsetPx}px), 0, 0)`,
          }}
        >
          {/* ================= PANEL 0: AI ASSISTANT (Image 2 Inspiration) ================= */}
          <section
            aria-label="AI Panel"
            className="w-1/3 h-full flex flex-col justify-between px-5 sm:px-8 pt-3 pb-2 overflow-y-auto skydive-scroll"
          >
            <div className="w-full max-w-xl mx-auto flex flex-col gap-3">
              {/* Floating dark translucent AI card */}
              <div
                className="rounded-[26px] bg-[#171717]/90 backdrop-blur-2xl border border-[#FFFFFF]/10 p-3.5 sm:p-4 shadow-2xl space-y-3"
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onAiSubmit();
                  }}
                  className="flex items-center gap-2.5 rounded-full bg-[#262626]/95 border border-[#FFFFFF]/8 px-3 py-2"
                >
                  <BrandLogo size="sm" surface="dark" alt="AI logo" />
                  <input
                    ref={aiInputRef}
                    type="text"
                    inputMode="none"
                    value={aiInput}
                    onChange={(e) => onAiInputChange(e.target.value)}
                    placeholder="Ask anything..."
                    aria-label="Message AI"
                    className="flex-1 bg-transparent text-[14px] text-[#FFFFFF] placeholder:text-[#A3A3A3] focus:outline-none min-w-0"
                  />
                  {aiInput.trim().length > 0 && (
                    <button
                      type="submit"
                      disabled={isAiBusy}
                      aria-label="Send message"
                      className="w-8 h-8 rounded-full bg-[#FFFFFF] text-[#000000] flex items-center justify-center shrink-0 hover:bg-[#E5E5E5] active:scale-95 transition-all disabled:opacity-50"
                    >
                      {isAiBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                      )}
                    </button>
                  )}
                </form>

                {/* 4 large square rounded-2xl action tiles */}
                <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
                  <button
                    type="button"
                    onClick={onToggleAiMic}
                    aria-label={isAiListening ? "Stop voice mode" : "Start voice mode"}
                    className={`aspect-square rounded-[20px] flex flex-col items-center justify-center gap-1 border transition-all active:scale-95 ${
                      isAiListening
                        ? "bg-[#FFFFFF] text-[#000000] border-[#FFFFFF]"
                        : "bg-[#262626]/90 text-[#FFFFFF] border-[#FFFFFF]/6 hover:bg-[#333333]/90"
                    }`}
                  >
                    <AudioLines className="w-6 h-6 sm:w-7 sm:h-7" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate("camera")}
                    aria-label="Open Camera"
                    className="aspect-square rounded-[20px] bg-[#262626]/90 text-[#FFFFFF] border border-[#FFFFFF]/6 hover:bg-[#333333]/90 flex flex-col items-center justify-center active:scale-95 transition-all"
                  >
                    <Camera className="w-6 h-6 sm:w-7 sm:h-7" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate("gallery")}
                    aria-label="Open Gallery"
                    className="aspect-square rounded-[20px] bg-[#262626]/90 text-[#FFFFFF] border border-[#FFFFFF]/6 hover:bg-[#333333]/90 flex flex-col items-center justify-center active:scale-95 transition-all"
                  >
                    <ImageIcon className="w-6 h-6 sm:w-7 sm:h-7" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (isAiListening) onToggleAiMic();
                      else onNavigate("conversations");
                    }}
                    aria-label="Voice chat & conversations"
                    className="aspect-square rounded-[20px] bg-[#262626]/90 text-[#FFFFFF] border border-[#FFFFFF]/6 hover:bg-[#333333]/90 flex flex-col items-center justify-center active:scale-95 transition-all"
                  >
                    {isAiListening ? (
                      <MicOff className="w-6 h-6 sm:w-7 sm:h-7" />
                    ) : (
                      <Mic className="w-6 h-6 sm:w-7 sm:h-7" />
                    )}
                  </button>
                </div>

                {/* Live Task / Latest Reply Feedback */}
                {(isAiBusy || liveTask || latestReply) && (
                  <div className="rounded-2xl bg-[#0F0F0F]/80 border border-[#FFFFFF]/8 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#A3A3A3]">
                        {isAiBusy
                          ? liveTask?.description || "SkyDive is thinking..."
                          : "Latest response"}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onNavigate("conversations")}
                          className="text-[11px] font-semibold text-[#FFFFFF] hover:underline whitespace-nowrap"
                        >
                          Open Chat
                        </button>
                        {liveTask && !isAiBusy && (
                          <button
                            type="button"
                            onClick={onDismissLiveTask}
                            aria-label="Dismiss status"
                            className="text-[#A3A3A3] hover:text-[#FFFFFF]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    {!isAiBusy && latestReply && (
                      <p className="text-[13px] text-[#E5E5E5] leading-relaxed line-clamp-4">
                        {latestReply.content}
                      </p>
                    )}
                    {!isAiBusy &&
                      latestReply?.toolsExecuted &&
                      latestReply.toolsExecuted.length > 0 && (
                        <p className="text-[11px] text-[#A3A3A3]">
                          {latestReply.toolsExecuted.map((t) => t.summary).join(" · ")}
                        </p>
                      )}
                  </div>
                )}
              </div>

              {/* Blended single-surface workspace jump strip with thin hairline dividers */}
              <div className="rounded-2xl bg-[#171717]/72 backdrop-blur-xl border border-[#FFFFFF]/10 grid grid-cols-4 divide-x divide-[#FFFFFF]/10 overflow-hidden">
                <button
                  type="button"
                  onClick={onOpenAllApps}
                  className="min-h-[42px] px-2 flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[#E5E5E5] hover:bg-[#FFFFFF]/8 transition-colors"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-[#A3A3A3] shrink-0" />
                  <span className="truncate">Apps</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenDiscovery}
                  className="min-h-[42px] px-2 flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[#E5E5E5] hover:bg-[#FFFFFF]/8 transition-colors"
                >
                  <Compass className="w-3.5 h-3.5 text-[#A3A3A3] shrink-0" />
                  <span className="truncate">Discover</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("artifactStudio")}
                  className="min-h-[42px] px-2 flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[#E5E5E5] hover:bg-[#FFFFFF]/8 transition-colors"
                >
                  <FolderCode className="w-3.5 h-3.5 text-[#A3A3A3] shrink-0" />
                  <span className="truncate">Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("themeUI")}
                  className="min-h-[42px] px-2 flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[#E5E5E5] hover:bg-[#FFFFFF]/8 transition-colors"
                >
                  <Palette className="w-3.5 h-3.5 text-[#A3A3A3] shrink-0" />
                  <span className="truncate">Theme</span>
                </button>
              </div>
            </div>

            <div className="h-4 shrink-0" />
          </section>

          {/* ================= PANEL 1: MINIMAL HOME (Image 1 Inspiration) ================= */}
          <section
            aria-label="Minimal Home"
            className="w-1/3 h-full flex flex-col justify-between px-5 sm:px-10 pt-2.5 pb-1.5 overflow-hidden"
          >
            {/* Top Clock + Date (left) and Notification Counter + Menu (right) */}
            <header className="w-full max-w-3xl mx-auto flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={onToggleClockFormat}
                  title="Tap to toggle 12h / 24h"
                  className="text-left focus:outline-none group"
                >
                  <div className="text-[32px] sm:text-[42px] font-light tracking-[-0.03em] leading-none text-[#FFFFFF] font-mono-tabular">
                    {timeString}
                  </div>
                </button>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <span className="text-[15.5px] sm:text-[18px] font-light text-[#F5F5F5]/95 tracking-[-0.01em]">
                    {dateString}
                  </span>
                  {tempDisplay && (
                    <button
                      type="button"
                      onClick={onOpenWeatherModal}
                      className="text-[12.5px] font-medium text-[#D4D4D4] hover:text-[#FFFFFF] transition-colors font-mono-tabular"
                    >
                      · {tempDisplay}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 pt-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setNotifOpen(true)}
                  aria-label={`Open notifications (${unreadCount} unread)`}
                  className="min-h-[32px] px-3 py-1 rounded-full bg-[#171717]/75 backdrop-blur-xl border border-[#FFFFFF]/22 hover:bg-[#262626]/85 flex items-center gap-1.5 text-[12px] font-semibold text-[#FFFFFF] font-mono-tabular transition-colors active:scale-95"
                >
                  <Bell className="w-3 h-3" />
                  <span>{totalNotifCount}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenMenu}
                  aria-label="Open Menu"
                  className="min-h-[32px] min-w-[32px] rounded-full bg-[#171717]/55 backdrop-blur-xl border border-[#FFFFFF]/12 hover:bg-[#262626]/80 flex items-center justify-center text-[#E5E5E5] transition-colors active:scale-95"
                >
                  <Menu className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            {/* Middle-Left Vertical Minimal App List */}
            <div className={`w-full max-w-3xl mx-auto flex-1 flex flex-col py-2 min-h-0 ${searching ? "overflow-y-auto skydive-scroll" : "justify-center"}`}>
              <div className="w-full max-w-xs sm:max-w-sm space-y-0.5">
                {searching && <SearchResults results={results} onPick={() => setQuickSearch("")} />}
                {!searching && coreApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={app.action}
                    className="group w-full min-h-[44px] sm:min-h-[48px] px-2 -mx-2 rounded-2xl flex items-center gap-3.5 text-left hover:bg-[#FFFFFF]/8 active:bg-[#FFFFFF]/12 transition-colors"
                  >
                    <span className="w-5 h-5 flex items-center justify-center shrink-0">
                      {app.hasAlert ? (
                        <Bell className="w-[15px] h-[15px] text-[#FFFFFF] fill-[#FFFFFF]" />
                      ) : (
                        <span className="w-[13px] h-[13px] rounded-full border-[1.6px] border-[#E5E5E5]/85 group-hover:border-[#FFFFFF] transition-colors" />
                      )}
                    </span>
                    <span
                      className={`text-[18.5px] sm:text-[21px] tracking-[-0.01em] transition-colors ${
                        app.hasAlert
                          ? "font-semibold text-[#FFFFFF]"
                          : "font-normal text-[#F5F5F5]/92 group-hover:text-[#FFFFFF]"
                      }`}
                    >
                      {app.label}
                    </span>
                    {app.subtitle && (
                      <span className="ml-auto text-[11px] text-[#A3A3A3] font-mono-tabular">
                        {app.subtitle}
                      </span>
                    )}
                  </button>
                ))}

                {searching && (
                  <button
                    type="button"
                    onClick={askAi}
                    className="w-full min-h-[46px] px-3 rounded-2xl bg-[#171717]/85 border border-[#FFFFFF]/12 flex items-center gap-2.5 text-[13.5px] text-[#F5F5F5]"
                  >
                    <BrandLogo size="xs" surface="dark" alt="AI" />
                    <span className="truncate">
                      Ask AI &ldquo;{quickSearch.trim()}&rdquo;
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Active type-to-filter readout (stays ultra-clean when empty) */}
            <div className="w-full max-w-3xl mx-auto flex items-center justify-between gap-2 shrink-0 min-h-[30px]">
              {quickSearch || searchFocused ? (
                <div
                  data-no-swipe="true"
                  className="flex items-center gap-2 rounded-full bg-[#171717]/82 backdrop-blur-xl border border-[#FFFFFF]/20 px-3 py-1.5 w-full sm:w-64"
                >
                  <Search className="w-3.5 h-3.5 text-[#A3A3A3] shrink-0" />
                  <input
                    type="text"
                    inputMode="none"
                    value={quickSearch}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setSearchFocused(false)}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleKeypadEnter();
                    }}
                    placeholder="Search apps, people, files..."
                    aria-label="Search phone"
                    className="flex-1 bg-transparent text-[12.5px] text-[#FFFFFF] placeholder:text-[#A3A3A3] focus:outline-none min-w-0"
                  />
                  {quickSearch && (
                    <button
                      type="button"
                      onClick={() => setQuickSearch("")}
                      aria-label="Clear filter"
                      className="text-[#A3A3A3] hover:text-[#FFFFFF]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-[#A3A3A3]/70 tracking-wide">
                  Type to search your phone
                </span>
              )}

              <button
                type="button"
                onClick={onOpenAllApps}
                className="text-[11.5px] font-medium text-[#D4D4D4]/85 hover:text-[#FFFFFF] whitespace-nowrap transition-colors"
              >
                All Apps
              </button>
            </div>
          </section>

          {/* ================= PANEL 2: TIPTAP QUICK NOTES ================= */}
          <section
            aria-label="Quick Notes"
            className="w-1/3 h-full flex flex-col px-5 sm:px-8 pt-2.5 pb-1.5 overflow-hidden"
          >
            <div className="w-full max-w-2xl mx-auto flex flex-col flex-1 min-h-0 gap-2">
              {/* Header: Quick Notes title + Save / Share / Clear */}
              <header className="flex items-center justify-between gap-2 shrink-0">
                <h2 className="text-[19px] sm:text-[22px] font-normal tracking-[-0.01em] text-[#FFFFFF]">
                  Quick Notes
                </h2>
                <div className="flex items-center gap-1.5 shrink-0">
                  {quickNotePlainText.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={handleSaveToNotes}
                      className="min-h-[30px] px-3 rounded-full bg-[#171717]/80 backdrop-blur-xl border border-[#FFFFFF]/15 hover:bg-[#262626] text-[11.5px] font-medium text-[#FFFFFF] flex items-center gap-1 whitespace-nowrap transition-colors active:scale-95"
                    >
                      {savedFeedback ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <span>Save</span>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleShareNote}
                    disabled={!quickNotePlainText.trim()}
                    className="min-h-[30px] px-3 rounded-full bg-[#171717]/80 backdrop-blur-xl border border-[#FFFFFF]/15 hover:bg-[#262626] text-[11.5px] font-medium text-[#E5E5E5] disabled:opacity-45 whitespace-nowrap transition-colors active:scale-95"
                  >
                    {shareFeedback || "Share"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      quickNoteRef.current?.clear();
                      setQuickNotePlainText("");
                      onQuickNoteChange({ html: "", text: "" });
                    }}
                    disabled={!quickNotePlainText.trim()}
                    className="min-h-[30px] px-3 rounded-full bg-[#000000]/85 backdrop-blur-xl border border-[#FFFFFF]/18 hover:bg-[#262626] text-[11.5px] font-medium text-[#FFFFFF] disabled:opacity-45 whitespace-nowrap transition-colors active:scale-95"
                  >
                    Clear
                  </button>
                </div>
              </header>

              {/* Real TipTap rich text scratchpad with slide-down formatting toolbar */}
              <TipTapQuickNote
                ref={quickNoteRef}
                initialContent={quickNoteHtml}
                variant="dark"
                placeholder="need to keep in mind..."
                onChange={(payload) => {
                  setQuickNotePlainText(payload.text);
                  onQuickNoteChange(payload);
                }}
                onSendToAI={handleSendCurrentNoteToAI}
                footerLeft={
                  <span className="font-mono-tabular">
                    {quickNotePlainText.trim().length} chars · auto-saved
                  </span>
                }
                footerRight={
                  <button
                    type="button"
                    onClick={() => onNavigate("notes")}
                    className="text-[#E5E5E5] hover:text-[#FFFFFF] font-medium"
                  >
                    All Notes ({counts.notes})
                  </button>
                }
              />
            </div>
          </section>
        </div>
      </div>

      {/* Compact Miniature 3-Icon Switcher above hairline (exact screenshot scale) */}
      <nav
        aria-label="Minimal Launcher Pages"
        className="relative z-20 shrink-0 px-6 pt-1 pb-0.5 flex flex-col items-center gap-1"
      >
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            onClick={() => setActivePanel("ai")}
            aria-label="AI Panel"
            aria-current={activePanel === "ai" ? "page" : undefined}
            className={`w-6 h-5 rounded-full flex items-center justify-center transition-all ${
              activePanel === "ai"
                ? "text-[#FFFFFF]"
                : "text-[#A3A3A3]/45 hover:text-[#E5E5E5]"
            }`}
          >
            <LayoutGrid className="w-[12px] h-[12px]" />
          </button>

          <button
            type="button"
            onClick={() => setActivePanel("home")}
            aria-label="Home Panel"
            aria-current={activePanel === "home" ? "page" : undefined}
            className={`w-6 h-5 rounded-full flex items-center justify-center transition-all ${
              activePanel === "home"
                ? "text-[#FFFFFF]"
                : "text-[#A3A3A3]/45 hover:text-[#E5E5E5]"
            }`}
          >
            <Home
              className={`w-[12px] h-[12px] ${
                activePanel === "home" ? "fill-current" : ""
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setActivePanel("notes")}
            aria-label="Quick Notes Panel"
            aria-current={activePanel === "notes" ? "page" : undefined}
            className={`w-6 h-5 rounded-full flex items-center justify-center transition-all ${
              activePanel === "notes"
                ? "text-[#FFFFFF]"
                : "text-[#A3A3A3]/45 hover:text-[#E5E5E5]"
            }`}
          >
            <NotebookPen className="w-[12px] h-[12px]" />
          </button>
        </div>
        <div className="w-full max-w-[300px] h-px bg-[#FFFFFF]/12" />
      </nav>

      {/* Built-in BlackBerry-style Translucent Screen Keypad with cursor glide */}
      <BuiltInKeypad
        layout={settings.keypadLayout}
        onKey={handleKeypadChar}
        onBackspace={handleKeypadBackspace}
        onEnter={handleKeypadEnter}
        onMoveCursor={handleKeypadMoveCursor}
        onOpenSettings={() =>
          onOpenKeyboardSettings
            ? onOpenKeyboardSettings()
            : onNavigate("settings")
        }
      />

      {/* Monochrome Dark Glass Notifications Sheet */}
      {notifOpen && (
        <div
          className="absolute inset-0 z-40 bg-[#000000]/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
          onClick={() => setNotifOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#171717]/95 backdrop-blur-2xl border border-[#FFFFFF]/15 p-5 shadow-2xl space-y-3 max-h-[80dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="text-[16px] font-semibold text-[#FFFFFF]">
                  Notifications
                </h3>
                <p className="text-[11.5px] text-[#A3A3A3]">
                  {unreadCount} unread · {totalNotifCount} total
                </p>
              </div>
              <div className="flex items-center gap-2">
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearNotifications}
                    className="min-h-[34px] px-3 rounded-full bg-[#262626] hover:bg-[#333333] text-[12px] font-medium text-[#E5E5E5] flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close notifications"
                  className="w-9 h-9 rounded-full bg-[#262626] hover:bg-[#333333] flex items-center justify-center text-[#FFFFFF]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 skydive-scroll min-h-0">
              <NotificationNotice />
              {notifications.length === 0 ? (
                <div className="py-8 text-center text-[13px] text-[#A3A3A3]">
                  You&apos;re all caught up.
                </div>
              ) : (
                notifications.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#262626]/85 border border-[#FFFFFF]/8 p-3 flex items-start justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onSelectNotification(item);
                      }}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="flex items-center gap-2">
                        {item.unread && (
                          <span className="w-2 h-2 rounded-full bg-[#FFFFFF] shrink-0" />
                        )}
                        <span className="text-[13px] font-semibold text-[#FFFFFF] truncate">
                          {item.app}
                        </span>
                        <span className="text-[11px] text-[#A3A3A3] ml-auto shrink-0 font-mono-tabular">
                          {item.time}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-[#D4D4D4] mt-0.5 line-clamp-2">
                        {item.body}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismissNotification(item.id)}
                      aria-label={`Dismiss ${item.app} notification`}
                      className="p-1.5 text-[#A3A3A3] hover:text-[#FFFFFF] shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
