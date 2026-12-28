import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Info,
  Keyboard,
  Loader2,
  Palette,
  RotateCcw,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Volume2,
} from "lucide-react";
import type {
  AIProviderId,
  KeypadLayoutSettings,
  SkyDiveSettings,
} from "../../types/skydive";
import { DEFAULT_KEYPAD_LAYOUT } from "../../services/skydiveStore";
import { BrandLogo } from "../common/BrandLogo";
import {
  editAIKey,
  hasAIKey,
  testAIProviderConnection,
} from "../../services/aiService";
import { MonoSwitch } from "../ui/MonoSwitch";
import { BuiltInKeypad } from "../home/BuiltInKeypad";

interface SettingsScreenProps {
  settings: SkyDiveSettings;
  initialTab?: string;
  onUpdate: (next: SkyDiveSettings) => void;
  onBack: () => void;
}

const TABS = [
  { id: "general", label: "General", icon: SlidersHorizontal },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "keyboard", label: "Keyboard", icon: Keyboard },
  { id: "ai", label: "AI", icon: Sparkles },
  { id: "voice", label: "Voice", icon: Volume2 },
  { id: "permissions", label: "Permissions", icon: Shield },
  { id: "about", label: "About", icon: Info },
] as const;

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  initialTab = "general",
  onUpdate,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [, setKeyVersion] = useState(0);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const refresh = () => setKeyVersion((v) => v + 1);
    window.addEventListener("skydive-keys-changed", refresh);
    return () => window.removeEventListener("skydive-keys-changed", refresh);
  }, []);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testAIProviderConnection(
      settings.aiProvider,
      settings.aiModel
    );
    setTestResult(res);
    setTesting(false);
  };

  const modelsForProvider = (p: AIProviderId): string[] => {
    if (p === "gemini") return ["gemini-4-hydrogen", "gemini-3.5-flash-lite"];
    if (p === "claude") return ["claude-sonnet-5-6", "claude-haiku-5-5"];
    if (p === "openai") return ["gpt-6-luna", "gpt-6.1-terra"];
    return ["deepseek-flash", "deepseek-v4-pro"];
  };

  const currentTabMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717]">
      {/* Clean minimal header */}
      <header className="flex items-center justify-between px-3 sm:px-5 py-2.5 bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F5F5F5]"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <BrandLogo size="sm" surface="light" alt="Launcher logo" />
          <h1 className="text-[15.5px] font-bold tracking-tight">Settings</h1>
        </div>
        <span className="text-[12px] font-medium text-[#A3A3A3]">
          {currentTabMeta.label}
        </span>
      </header>

      {/* Mature Split-Pane Settings Layout: Left Sidebar Rail + Unified Hairline Surfaces */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Navigation Rail */}
        <aside
          aria-label="Settings sections"
          className="w-[70px] sm:w-44 md:w-52 bg-[#FFFFFF] border-r border-[#E5E5E5] py-2 px-1.5 sm:px-2.5 overflow-y-auto skydive-scroll shrink-0 flex flex-col gap-0.5"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`w-full rounded-xl flex flex-col sm:flex-row items-center sm:items-center gap-1 sm:gap-2.5 px-1.5 sm:px-3 py-2.5 text-left transition-colors ${
                  active
                    ? "bg-[#171717] text-[#FFFFFF]"
                    : "text-[#262626] hover:bg-[#F5F5F5]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-[9.5px] sm:text-[13px] font-semibold truncate max-w-full">
                  {t.label}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Right Detail Content */}
        <main className="flex-1 min-w-0 overflow-y-auto p-3.5 sm:p-6 skydive-scroll">
          <div className="max-w-2xl space-y-5">
            {activeTab === "general" && (
              <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden">
                <div className="p-4 space-y-2">
                  <label
                    htmlFor="skydive-profile-name"
                    className="block text-[13px] font-semibold text-[#171717]"
                  >
                    Profile Name
                  </label>
                  <p className="text-[11.5px] text-[#A3A3A3]">
                    Used across greetings and AI assistant context
                  </p>
                  <input
                    id="skydive-profile-name"
                    type="text"
                    value={settings.userName}
                    onChange={(e) =>
                      onUpdate({ ...settings, userName: e.target.value })
                    }
                    placeholder="Ayuba"
                    className="w-full rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[13.5px] font-medium focus:outline-none focus:border-[#171717]"
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-semibold">Clock Format</p>
                    <p className="text-[11.5px] text-[#A3A3A3]">
                      12-hour or 24-hour launcher clock
                    </p>
                  </div>
                  <div className="flex rounded-lg bg-[#F5F5F5] p-0.5 border border-[#E5E5E5] shrink-0">
                    {(["12h", "24h"] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() =>
                          onUpdate({ ...settings, timeFormat: fmt })
                        }
                        className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold ${
                          settings.timeFormat === fmt
                            ? "bg-[#171717] text-[#FFFFFF]"
                            : "text-[#262626]"
                        }`}
                      >
                        {fmt.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-semibold">Temperature Unit</p>
                    <p className="text-[11.5px] text-[#A3A3A3]">
                      Applies to weather on home and Discovery
                    </p>
                  </div>
                  <div className="flex rounded-lg bg-[#F5F5F5] p-0.5 border border-[#E5E5E5] shrink-0">
                    {(["C", "F"] as const).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => onUpdate({ ...settings, tempUnit: unit })}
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
              </section>
            )}

            {activeTab === "appearance" && (
              <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden">
                <div className="p-4 space-y-2.5">
                  <div>
                    <p className="text-[13px] font-semibold">Surface Mode</p>
                    <p className="text-[11.5px] text-[#A3A3A3]">
                      Monochrome palette mode for Dot Split themes
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#F5F5F5] p-1 border border-[#E5E5E5]">
                    {(
                      [
                        { id: "split", label: "Split" },
                        { id: "light", label: "Light" },
                        { id: "dark", label: "Charcoal" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdate({ ...settings, themeMode: m.id })}
                        className={`py-1.5 px-2 rounded-lg text-[12px] font-semibold transition-colors ${
                          settings.themeMode === m.id
                            ? "bg-[#171717] text-[#FFFFFF]"
                            : "text-[#262626] hover:bg-[#E5E5E5]/60"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-semibold">
                      Corner Dot Matrix
                    </p>
                    <p className="text-[11.5px] text-[#A3A3A3]">
                      Subtle diagonal halftone dots in wallpaper corners
                    </p>
                  </div>
                  <MonoSwitch
                    checked={settings.showDots}
                    onChange={(next) =>
                      onUpdate({ ...settings, showDots: next })
                    }
                    ariaLabel="Toggle Corner Dot Matrix"
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-semibold">
                      Monochrome Wallpapers
                    </p>
                    <p className="text-[11.5px] text-[#A3A3A3]">
                      Render photo wallpapers in strict black &amp; white
                    </p>
                  </div>
                  <MonoSwitch
                    checked={settings.monochromeWallpaper}
                    onChange={(next) =>
                      onUpdate({ ...settings, monochromeWallpaper: next })
                    }
                    ariaLabel="Toggle Monochrome Wallpapers"
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-semibold">
                      Compact Shortcut Spacing
                    </p>
                    <p className="text-[11.5px] text-[#A3A3A3]">
                      Tighter vertical rhythm in Classic launcher mode
                    </p>
                  </div>
                  <MonoSwitch
                    checked={settings.compactShortcuts}
                    onChange={(next) =>
                      onUpdate({ ...settings, compactShortcuts: next })
                    }
                    ariaLabel="Toggle Compact Shortcut Spacing"
                  />
                </div>
              </section>
            )}

            {activeTab === "keyboard" &&
              (() => {
                const kp: KeypadLayoutSettings = {
                  keyHeightPx:
                    settings.keypadLayout?.keyHeightPx ??
                    DEFAULT_KEYPAD_LAYOUT.keyHeightPx,
                  rowSpacingPx:
                    settings.keypadLayout?.rowSpacingPx ??
                    DEFAULT_KEYPAD_LAYOUT.rowSpacingPx,
                  keySpacingPx:
                    settings.keypadLayout?.keySpacingPx ??
                    DEFAULT_KEYPAD_LAYOUT.keySpacingPx,
                  bottomPaddingPx:
                    settings.keypadLayout?.bottomPaddingPx ??
                    DEFAULT_KEYPAD_LAYOUT.bottomPaddingPx,
                  fontSizePx:
                    settings.keypadLayout?.fontSizePx ??
                    DEFAULT_KEYPAD_LAYOUT.fontSizePx,
                };

                const updateKp = (patch: Partial<KeypadLayoutSettings>) => {
                  onUpdate({
                    ...settings,
                    keypadLayout: { ...kp, ...patch },
                  });
                };

                return (
                  <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden">
                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[13px] font-semibold">
                            Built-in Keypad Layout
                          </p>
                          <p className="text-[11.5px] text-[#A3A3A3]">
                            Live preview — drag sliders to resize height &amp; spacing
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate({
                              ...settings,
                              keypadLayout: { ...DEFAULT_KEYPAD_LAYOUT },
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] hover:bg-[#E5E5E5] text-[11.5px] font-semibold flex items-center gap-1 whitespace-nowrap"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>

                      <BuiltInKeypad
                        layout={kp}
                        previewMode
                        onKey={() => {}}
                        onBackspace={() => {}}
                        onEnter={() => {}}
                      />
                    </div>

                    <div className="p-4 space-y-3.5">
                      <div>
                        <div className="flex justify-between text-[12.5px] font-medium mb-1">
                          <span>Key Height</span>
                          <span className="font-mono-tabular text-[#A3A3A3]">
                            {kp.keyHeightPx}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={32}
                          max={60}
                          step={1}
                          value={kp.keyHeightPx}
                          onChange={(e) =>
                            updateKp({ keyHeightPx: Number(e.target.value) })
                          }
                          className="w-full accent-[#171717]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[12.5px] font-medium mb-1">
                          <span>Row Spacing</span>
                          <span className="font-mono-tabular text-[#A3A3A3]">
                            {kp.rowSpacingPx}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={14}
                          step={1}
                          value={kp.rowSpacingPx}
                          onChange={(e) =>
                            updateKp({ rowSpacingPx: Number(e.target.value) })
                          }
                          className="w-full accent-[#171717]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[12.5px] font-medium mb-1">
                          <span>Key Horizontal Gap</span>
                          <span className="font-mono-tabular text-[#A3A3A3]">
                            {kp.keySpacingPx}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={8}
                          step={1}
                          value={kp.keySpacingPx}
                          onChange={(e) =>
                            updateKp({ keySpacingPx: Number(e.target.value) })
                          }
                          className="w-full accent-[#171717]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[12.5px] font-medium mb-1">
                          <span>Bottom Space</span>
                          <span className="font-mono-tabular text-[#A3A3A3]">
                            {kp.bottomPaddingPx}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={4}
                          max={48}
                          step={2}
                          value={kp.bottomPaddingPx}
                          onChange={(e) =>
                            updateKp({
                              bottomPaddingPx: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#171717]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[12.5px] font-medium mb-1">
                          <span>Key Label Size</span>
                          <span className="font-mono-tabular text-[#A3A3A3]">
                            {kp.fontSizePx}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={15}
                          max={26}
                          step={1}
                          value={kp.fontSizePx}
                          onChange={(e) =>
                            updateKp({ fontSizePx: Number(e.target.value) })
                          }
                          className="w-full accent-[#171717]"
                        />
                      </div>
                    </div>
                  </section>
                );
              })()}

            {activeTab === "ai" && (
              <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden">
                <div className="p-4 space-y-2.5">
                  <p className="text-[13px] font-semibold">
                    AI Provider Adapter
                  </p>
                  <div className="divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-xl overflow-hidden">
                    {(
                      [
                        { id: "gemini", label: "Google Gemini" },
                        { id: "claude", label: "Anthropic Claude" },
                        { id: "openai", label: "OpenAI" },
                        { id: "deepseek", label: "DeepSeek" },
                      ] as const
                    ).map((p) => {
                      const configured = hasAIKey(p.id);
                      const active = settings.aiProvider === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            onUpdate({
                              ...settings,
                              aiProvider: p.id,
                              aiModel: modelsForProvider(p.id)[0],
                            })
                          }
                          className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left transition-colors ${
                            active
                              ? "bg-[#171717] text-[#FFFFFF]"
                              : "bg-[#FFFFFF] text-[#171717] hover:bg-[#F5F5F5]"
                          }`}
                        >
                          <div>
                            <p className="text-[12.5px] font-semibold">
                              {p.label}
                            </p>
                            <p className="text-[10.5px] opacity-70">
                              {configured ? "Your key is saved" : "No key added"}
                            </p>
                          </div>
                          {active && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <p className="text-[12.5px] font-semibold">Preferred Model</p>
                  <div className="flex flex-wrap gap-1.5">
                    {modelsForProvider(settings.aiProvider).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onUpdate({ ...settings, aiModel: m })}
                        className={`px-3 py-1.5 rounded-lg font-mono-tabular text-[11.5px] font-medium border ${
                          settings.aiModel === m
                            ? "bg-[#171717] text-[#FFFFFF] border-[#171717]"
                            : "bg-[#F5F5F5] text-[#262626] border-[#E5E5E5]"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 space-y-2.5">
                  <p className="text-[11.5px] text-[#A3A3A3]">
                    The assistant has direct access to launcher layout, wallpapers,
                    keypad sizing, Quick Notes, saved Notes, Tasks, notifications,
                    Artifact Studio, and Phone Intelligence.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!editAIKey(settings.aiProvider)) {
                        setTestResult({ ok: false, message: "Add your key inside the Android app." });
                      }
                    }}
                    className="w-full py-2.5 rounded-xl border border-[#171717] text-[12.5px] font-semibold"
                  >
                    Add or Change My API Key
                  </button>
                  <p className="text-[11.5px] text-[#A3A3A3]">
                    Your key is encrypted on this phone and sent only to the provider you choose.
                  </p>
                  <button
                    type="button"
                    onClick={handleTest}
                    disabled={testing}
                    className="w-full py-2.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[12.5px] font-semibold flex items-center justify-center gap-2"
                  >
                    {testing && <Loader2 className="w-4 h-4 animate-spin" />}
                    Test Provider Connection
                  </button>
                  {testResult && (
                    <div
                      className={`rounded-xl p-2.5 text-[12px] flex items-start gap-2 ${
                        testResult.ok
                          ? "bg-[#F5F5F5] text-[#171717] border border-[#E5E5E5]"
                          : "bg-[#171717] text-[#FFFFFF]"
                      }`}
                    >
                      {testResult.ok ? (
                        <Check className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>{testResult.message}</span>
                    </div>
                  )}
                </div>
              </section>
            )}

            {activeTab === "voice" && (
              <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden">
                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-semibold">
                      Spoken Responses (TTS)
                    </p>
                    <p className="text-[11.5px] text-[#A3A3A3]">
                      Speak concise AI replies &amp; task status updates
                    </p>
                  </div>
                  <MonoSwitch
                    checked={settings.voiceEnabled}
                    onChange={(next) =>
                      onUpdate({ ...settings, voiceEnabled: next })
                    }
                    ariaLabel="Toggle Spoken Responses"
                  />
                </div>

                <div className="p-4 space-y-3.5">
                  <div>
                    <div className="flex justify-between text-[12.5px] font-medium mb-1">
                      <span>Speech Speed</span>
                      <span className="font-mono-tabular text-[#A3A3A3]">
                        {settings.voiceRate.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={1.4}
                      step={0.1}
                      value={settings.voiceRate}
                      onChange={(e) =>
                        onUpdate({
                          ...settings,
                          voiceRate: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#171717]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[12.5px] font-medium mb-1">
                      <span>Speech Volume</span>
                      <span className="font-mono-tabular text-[#A3A3A3]">
                        {Math.round(settings.voiceVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1.0}
                      step={0.1}
                      value={settings.voiceVolume}
                      onChange={(e) =>
                        onUpdate({
                          ...settings,
                          voiceVolume: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#171717]"
                    />
                  </div>
                </div>
              </section>
            )}

            {activeTab === "permissions" && (
              <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden">
                {(
                  [
                    {
                      key: "camera",
                      label: "Camera",
                      desc: "Lens & photo capture",
                    },
                    {
                      key: "microphone",
                      label: "Microphone",
                      desc: "Explicit-tap speech-to-text input",
                    },
                    {
                      key: "contacts",
                      label: "Contacts",
                      desc: "Contact search in Call & Message",
                    },
                    {
                      key: "notifications",
                      label: "Notification Listener",
                      desc: "Populates Notifications panel",
                    },
                    {
                      key: "location",
                      label: "Location",
                      desc: "Weather & Google Location shortcut",
                    },
                    {
                      key: "calendar",
                      label: "Calendar",
                      desc: "Schedule awareness & Calendar tile",
                    },
                    {
                      key: "accessibility",
                      label: "Accessibility & Intents",
                      desc: "Safe system navigation shortcuts",
                    },
                  ] as const
                ).map((perm) => {
                  const enabled = settings.permissions[perm.key];
                  return (
                    <div
                      key={perm.key}
                      className="p-3.5 sm:px-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold">
                          {perm.label}{" "}
                          <span className="text-[10.5px] font-normal text-[#A3A3A3]">
                            · {enabled ? "On" : "Off"}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#A3A3A3] truncate">
                          {perm.desc}
                        </p>
                      </div>
                      <MonoSwitch
                        checked={enabled}
                        onChange={(next) =>
                          onUpdate({
                            ...settings,
                            permissions: {
                              ...settings.permissions,
                              [perm.key]: next,
                            },
                          })
                        }
                        ariaLabel={`Toggle ${perm.label} permission`}
                      />
                    </div>
                  );
                })}
              </section>
            )}

            {activeTab === "about" && (
              <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden text-[12.5px] text-[#262626]">
                <div className="p-4 flex items-start gap-3">
                  <BrandLogo size="lg" surface="light" alt="Launcher logo" />
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-[15px] font-bold text-[#171717]">
                      Monochrome AI Launcher
                    </h2>
                    <p className="leading-relaxed">
                      Strict monochrome personal workspace uniting minimalist
                      launcher navigation, built-in adjustable keypad, rich TipTap
                      Quick Notes, Artifact Studio, Phone Intelligence, and deep
                      AI tool execution.
                    </p>
                  </div>
                </div>
                <div className="p-4 text-[11.5px] text-[#A3A3A3]">
                  Native Android target: Kotlin · Jetpack Compose · Room DB ·
                  Android Keystore · HOME Intent Filter.
                </div>
              </section>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
