import React, { useState } from "react";
import { Menu, Pause, Play, SlidersHorizontal, Volume2, X } from "lucide-react";
import type {
  EyeState,
  GoogleShortcutId,
  LauncherScreen,
  LiveTaskNotification,
  MusicTrack,
  SkyDiveArtifact,
  SkyDiveNotificationItem,
  SkyDiveSettings,
  WeatherData,
} from "../../types/skydive";
import { WALLPAPER_OPTIONS } from "../../services/skydiveStore";
import { launchNativeOrWeb } from "../../services/nativeBridge";
import { WallpaperBackground } from "./DotPatterns";
import { GreetingWidget } from "./GreetingWidget";
import { DotMatrixClock } from "./DotMatrixClock";
import { AssistantEyes } from "./AssistantEyes";
import { AIInputBar } from "./AIInputBar";
import { AppShortcutGrid } from "./AppShortcutGrid";
import { GoogleWidget } from "./GoogleWidget";
import { NotificationWidget } from "./NotificationWidget";
import { ArtifactDockWidget } from "./ArtifactDockWidget";
import { GoogleSearchBar } from "./GoogleSearchBar";
import { TaskStatusNotification } from "./TaskStatusNotification";

interface SkyDiveHomeScreenProps {
  now: Date;
  isLandscape: boolean;
  isShortLandscape: boolean;
  settings: SkyDiveSettings;
  weather: WeatherData | null;
  weatherLoading: boolean;
  onOpenWeatherModal: () => void;
  eyeState: EyeState;
  gaze: { x: number; y: number };
  aiInput: string;
  onAiInputChange: (val: string) => void;
  onAiSubmit: () => void;
  onToggleAiMic: () => void;
  isAiListening: boolean;
  isAiBusy: boolean;
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  onSearchSubmit: (q: string) => void;
  onToggleSearchMic: () => void;
  isSearchListening: boolean;
  notifications: SkyDiveNotificationItem[];
  onDismissNotification: (id: string) => void;
  onSelectNotification: (item: SkyDiveNotificationItem) => void;
  liveTask: LiveTaskNotification | null;
  onDismissLiveTask: () => void;
  onCancelLiveTask: () => void;
  activeTrack: MusicTrack | null;
  isPlayingMusic: boolean;
  onToggleMusic: () => void;
  onCloseMusic: () => void;
  counts: {
    notes: number;
    tasksPending: number;
    conversations: number;
    photos: number;
  };
  onNavigate: (screen: LauncherScreen) => void;
  artifacts: SkyDiveArtifact[];
  onOpenArtifactScreen: (artifactId?: string) => void;
  onOpenMenu: () => void;
  onOpenSensorTools: () => void;
  onToggleClockFormat: () => void;
  onOpenGoogleShortcut: (id: GoogleShortcutId) => void;
  onEyesInteract: () => void;
}

export const SkyDiveHomeScreen: React.FC<SkyDiveHomeScreenProps> = ({
  now,
  isLandscape,
  isShortLandscape,
  settings,
  weather,
  weatherLoading,
  onOpenWeatherModal,
  eyeState,
  gaze,
  aiInput,
  onAiInputChange,
  onAiSubmit,
  onToggleAiMic,
  isAiListening,
  isAiBusy,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  onToggleSearchMic,
  isSearchListening,
  notifications,
  onDismissNotification,
  onSelectNotification,
  liveTask,
  onDismissLiveTask,
  onCancelLiveTask,
  activeTrack,
  isPlayingMusic,
  onToggleMusic,
  onCloseMusic,
  counts,
  onNavigate,
  artifacts,
  onOpenArtifactScreen,
  onOpenMenu,
  onOpenSensorTools,
  onToggleClockFormat,
  onOpenGoogleShortcut,
  onEyesInteract,
}) => {
  const [notifExpanded, setNotifExpanded] = useState(true);

  const activeWp = WALLPAPER_OPTIONS.find((w) => w.id === settings.wallpaperId);
  const greetingOnDark =
    activeWp && activeWp.id !== "dot-split"
      ? activeWp.tone === "dark"
      : settings.themeMode === "dark";

  const hasFloatingBar =
    (liveTask && liveTask.status !== "Idle") || Boolean(activeTrack);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#F5F5F5]">
      {/* Swappable Wallpaper + Integrated Dot Matrix Theme Layer */}
      <WallpaperBackground settings={settings} isLandscape={isLandscape} />

      {!isLandscape ? (
        /* ============================================================
           PORTRAIT MODE (Phones & Portrait Tablets): Exact Vertical Stack
           ============================================================ */
        <div className="relative z-10 flex flex-col w-full max-w-[780px] mx-auto h-full px-3.5 sm:px-6 pt-2 sm:pt-4 pb-2.5 sm:pb-4 gap-2 sm:gap-3 overflow-hidden">
          <div className="flex items-start justify-between gap-2 shrink-0">
            <div className="pt-0.5 pl-0.5">
              <GreetingWidget
                userName={settings.userName}
                now={now}
                onDark={greetingOnDark}
                onTapProfile={() => onNavigate("settings")}
              />
            </div>

            <div className="flex items-start gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenSensorTools}
                aria-label="Open sensors and prompt tester"
                title="Sensors & Quick Prompts"
                className="hidden sm:inline-flex items-center gap-1.5 h-[36px] px-2.5 rounded-xl bg-[#FFFFFF]/90 border border-[#E5E5E5] text-[#171717] text-[11px] font-semibold hover:border-[#171717] transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Sensors</span>
              </button>

              <DotMatrixClock
                now={now}
                format={settings.timeFormat}
                onToggleFormat={onToggleClockFormat}
                weather={weather}
                weatherLoading={weatherLoading}
                tempUnit={settings.tempUnit}
                onOpenWeatherSettings={onOpenWeatherModal}
              />

              <button
                type="button"
                onClick={onOpenMenu}
                aria-label="Open Menu"
                className="w-[38px] h-[38px] sm:w-[42px] sm:h-[42px] rounded-2xl bg-[#262626] border border-[#404040]/60 text-[#FFFFFF] flex items-center justify-center shadow-sm hover:bg-[#000000] transition-colors active:scale-95"
              >
                <Menu className="w-4 h-4 sm:w-5 sm:h-5 stroke-[1.9]" />
              </button>
            </div>
          </div>

          <AssistantEyes
            state={eyeState}
            gaze={gaze}
            onInteract={onEyesInteract}
          />

          <AIInputBar
            value={aiInput}
            onChange={onAiInputChange}
            onSubmit={onAiSubmit}
            onToggleMic={onToggleAiMic}
            isListening={isAiListening}
            isBusy={isAiBusy}
          />

          <div className="flex-1 min-h-0 flex flex-col gap-2 sm:gap-3">
            <div className="flex-1 min-h-0">
              <AppShortcutGrid
                onNavigate={onNavigate}
                compact={settings.compactShortcuts}
                counts={counts}
              />
            </div>

            <div className="flex-[1.35] min-h-0 grid grid-cols-12 gap-2 sm:gap-3 items-start">
              <div className="col-span-6 h-full min-h-0">
                <GoogleWidget onOpenShortcut={onOpenGoogleShortcut} />
              </div>
              <div className="col-span-6 h-full min-h-0 flex flex-col">
                <NotificationWidget
                  notifications={notifications}
                  expanded={notifExpanded}
                  onToggleExpand={() => setNotifExpanded((prev) => !prev)}
                  onDismiss={onDismissNotification}
                  onSelectNotification={onSelectNotification}
                />
                <ArtifactDockWidget
                  visible={!notifExpanded}
                  artifacts={artifacts}
                  onOpenStudio={() => onOpenArtifactScreen()}
                  onSelectArtifact={(id) => onOpenArtifactScreen(id)}
                />
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <GoogleSearchBar
              query={searchQuery}
              onChange={onSearchQueryChange}
              onSubmit={onSearchSubmit}
              onToggleVoiceSearch={onToggleSearchMic}
              onOpenLens={() => onNavigate("camera")}
              isListening={isSearchListening}
            />
          </div>
        </div>
      ) : (
        /* ============================================================
           TAB / LANDSCAPE MODE (Rotated Phones & Landscape Tablets/Desktops)
           ============================================================ */
        <div className="relative z-10 flex w-full h-full overflow-hidden">
          {/* Left 67% Workspace */}
          <div
            className={`w-[67%] h-full min-h-0 flex flex-col justify-between overflow-hidden ${
              isShortLandscape ? "px-3.5 py-2 gap-1.5" : "px-7 py-5 lg:px-10 lg:py-6 gap-3"
            }`}
          >
            {isShortLandscape ? (
              /* Rotated Phone: Greeting & Eyes side-by-side to maximize height */
              <div className="flex items-center gap-3 shrink-0">
                <div className="shrink-0 pl-1">
                  <GreetingWidget
                    userName={settings.userName}
                    now={now}
                    onDark={greetingOnDark}
                    onTapProfile={() => onNavigate("settings")}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <AssistantEyes
                    state={eyeState}
                    gaze={gaze}
                    onInteract={onEyesInteract}
                  />
                </div>
              </div>
            ) : (
              /* Tablet / Wide Landscape: Greeting + Sensors header, then wide Eyes */
              <>
                <div className="flex items-start justify-between gap-3 shrink-0 pl-3">
                  <GreetingWidget
                    userName={settings.userName}
                    now={now}
                    onDark={greetingOnDark}
                    onTapProfile={() => onNavigate("settings")}
                  />
                  <button
                    type="button"
                    onClick={onOpenSensorTools}
                    className="px-3 py-1.5 rounded-xl bg-[#FFFFFF]/90 border border-[#E5E5E5] text-[#171717] text-[12px] font-semibold inline-flex items-center gap-1.5 hover:border-[#171717] transition-colors shrink-0"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Sensors & Prompts</span>
                  </button>
                </div>

                <div className="w-full max-w-[680px] mx-auto shrink-0">
                  <AssistantEyes
                    state={eyeState}
                    gaze={gaze}
                    onInteract={onEyesInteract}
                  />
                </div>
              </>
            )}

            <div
              className={`w-full ${
                isShortLandscape ? "" : "max-w-[680px] mx-auto"
              } shrink-0`}
            >
              <AIInputBar
                value={aiInput}
                onChange={onAiInputChange}
                onSubmit={onAiSubmit}
                onToggleMic={onToggleAiMic}
                isListening={isAiListening}
                isBusy={isAiBusy}
              />
            </div>

            <div
              className={`w-full flex-1 min-h-0 ${
                isShortLandscape ? "" : "max-w-[680px] mx-auto max-h-[260px]"
              }`}
            >
              <AppShortcutGrid
                onNavigate={onNavigate}
                compact={isShortLandscape || settings.compactShortcuts}
                counts={counts}
              />
            </div>

            <div
              className={`w-full ${
                isShortLandscape ? "" : "max-w-[680px] mx-auto"
              } shrink-0`}
            >
              <GoogleSearchBar
                query={searchQuery}
                onChange={onSearchQueryChange}
                onSubmit={onSearchSubmit}
                onToggleVoiceSearch={onToggleSearchMic}
                onOpenLens={() => onNavigate("camera")}
                isListening={isSearchListening}
              />
            </div>
          </div>

          {/* Right 33% Dark Workspace */}
          <div
            className={`w-[33%] h-full min-h-0 flex flex-col justify-between overflow-hidden ${
              isShortLandscape ? "px-2.5 py-2 gap-1.5" : "px-5 py-5 lg:px-7 lg:py-6 gap-3"
            }`}
          >
            <div className="flex items-start justify-end gap-1.5 sm:gap-2 shrink-0">
              <DotMatrixClock
                now={now}
                format={settings.timeFormat}
                onToggleFormat={onToggleClockFormat}
                weather={weather}
                weatherLoading={weatherLoading}
                tempUnit={settings.tempUnit}
                onOpenWeatherSettings={onOpenWeatherModal}
              />

              <button
                type="button"
                onClick={onOpenMenu}
                aria-label="Open Menu"
                className="w-[38px] h-[38px] sm:w-[42px] sm:h-[42px] rounded-2xl bg-[#262626] border border-[#404040]/60 text-[#FFFFFF] flex items-center justify-center shadow-sm hover:bg-[#000000] transition-colors active:scale-95 shrink-0"
              >
                <Menu className="w-4 h-4 sm:w-5 sm:h-5 stroke-[1.9]" />
              </button>
            </div>

            <div className="flex-1 min-h-0 flex flex-col">
              <NotificationWidget
                notifications={notifications}
                expanded={notifExpanded}
                onToggleExpand={() => setNotifExpanded((prev) => !prev)}
                onDismiss={onDismissNotification}
                onSelectNotification={onSelectNotification}
              />
              <ArtifactDockWidget
                visible={!notifExpanded}
                artifacts={artifacts}
                compact={isShortLandscape}
                onOpenStudio={() => onOpenArtifactScreen()}
                onSelectArtifact={(id) => onOpenArtifactScreen(id)}
              />
            </div>

            <div
              className={`shrink-0 ${
                isShortLandscape ? "pb-0.5" : "h-[195px] lg:h-[215px] pb-1"
              }`}
            >
              <GoogleWidget
                onOpenShortcut={onOpenGoogleShortcut}
                horizontalStrip={isShortLandscape}
              />
            </div>
          </div>
        </div>
      )}

      {/* Floating Live Task / Music Overlay */}
      {hasFloatingBar && (
        <div className="pointer-events-none absolute inset-x-3.5 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[440px] bottom-[50px] sm:bottom-[64px] z-30 flex flex-col gap-2">
          {liveTask && liveTask.status !== "Idle" && (
            <div className="pointer-events-auto">
              <TaskStatusNotification
                task={liveTask}
                onDismiss={onDismissLiveTask}
                onCancel={onCancelLiveTask}
              />
            </div>
          )}

          {activeTrack && (
            <div className="pointer-events-auto w-full rounded-2xl bg-[#171717] text-[#FFFFFF] border border-[#262626] px-3.5 py-2 flex items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full bg-[#262626] flex items-center justify-center shrink-0">
                  <Volume2 className="w-3.5 h-3.5 text-[#FFFFFF]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#FFFFFF] truncate">
                    {activeTrack.title}
                  </p>
                  <p className="text-[10.5px] text-[#A3A3A3] truncate">
                    {activeTrack.artist} · {activeTrack.duration}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onToggleMusic}
                  aria-label={isPlayingMusic ? "Pause music" : "Play music"}
                  className="w-8 h-8 rounded-full bg-[#FFFFFF] text-[#171717] flex items-center justify-center hover:bg-[#E5E5E5]"
                >
                  {isPlayingMusic ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onCloseMusic}
                  aria-label="Close music player"
                  className="w-7 h-7 rounded-full text-[#A3A3A3] hover:text-[#FFFFFF] flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
