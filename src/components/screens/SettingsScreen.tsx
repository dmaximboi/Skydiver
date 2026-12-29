import React, { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { AIProviderId, KeypadLayoutSettings, SkyDiveSettings } from "../../types/skydive";
import { DEFAULT_KEYPAD_LAYOUT, WALLPAPER_OPTIONS } from "../../services/skydiveStore";
import {
  editAIKey,
  hasAIKey,
  listModels,
  rememberModel,
  testAIProviderConnection,
} from "../../services/aiService";
import { UpdateButton } from "../UpdateButton";
import { MonoSwitch } from "../ui/MonoSwitch";
import { BuiltInKeypad } from "../home/BuiltInKeypad";
import { hasNativeNotificationAccess, hasNativeNotificationFeature, openNativeNotificationAccessSettings } from "../../services/nativeBridge";

interface SettingsScreenProps {
  settings: SkyDiveSettings;
  initialTab?: string;
  onUpdate: (next: SkyDiveSettings) => void;
  onBack: () => void;
}

const PAGES = [
  { id: "general", label: "General", summary: "Name, clock, temperature" },
  { id: "appearance", label: "Display", summary: "Theme and wallpaper" },
  { id: "keyboard", label: "Keyboard", summary: "Key size and spacing" },
  { id: "ai", label: "AI", summary: "Provider, API key, model" },
  { id: "voice", label: "Sound and voice", summary: "Spoken replies" },
  { id: "permissions", label: "Privacy", summary: "What SkyDive may use" },
  { id: "about", label: "About", summary: "Version information" },
];

const PROVIDERS: Array<{ id: AIProviderId; label: string }> = [
  { id: "gemini", label: "Google Gemini" },
  { id: "claude", label: "Anthropic Claude" },
  { id: "openai", label: "OpenAI" },
  { id: "deepseek", label: "DeepSeek" },
];

const Header = ({ children }: { children: React.ReactNode }) => (
  <p className="px-5 pt-5 pb-1 text-[13px] font-semibold text-[#525252]">{children}</p>
);

const Row = ({
  title,
  summary,
  onClick,
  end,
}: {
  title: string;
  summary?: string;
  onClick?: () => void;
  end?: React.ReactNode;
}) => {
  const text = (
    <span className="min-w-0 flex-1">
      <span className="block text-[16px] break-words">{title}</span>
      {summary && <span className="block text-[13.5px] text-[#737373]">{summary}</span>}
    </span>
  );
  const style = "w-full min-h-[60px] px-5 py-3 flex items-center gap-4 text-left";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${style} active:bg-[#F0F0F0]`}>
      {text}
      {end}
    </button>
  ) : (
    <div className={style}>
      {text}
      {end}
    </div>
  );
};

const Radio = ({ checked }: { checked: boolean }) => (
  <span
    aria-hidden="true"
    className={`w-5 h-5 shrink-0 rounded-full border-2 ${
      checked ? "border-[#171717] border-[6px]" : "border-[#737373]"
    }`}
  />
);

const Toggle = ({
  title,
  summary,
  checked,
  onChange,
}: {
  title: string;
  summary?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) => (
  <Row
    title={title}
    summary={summary}
    end={<MonoSwitch checked={checked} onChange={onChange} ariaLabel={title} />}
  />
);

const Slider = ({
  title,
  value,
  label,
  min,
  max,
  step,
  onChange,
}: {
  title: string;
  value: number;
  label: string;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
}) => (
  <div className="px-5 py-3">
    <div className="flex justify-between text-[16px]">
      <span>{title}</span>
      <span className="text-[13.5px] text-[#737373]">{label}</span>
    </div>
    <input
      type="range"
      aria-label={title}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[#171717]"
    />
  </div>
);

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  initialTab = "general",
  onUpdate,
  onBack,
}) => {
  // Like Android Settings: a main list first, unless a specific page was requested.
  const startPage = initialTab === "general" ? "" : initialTab;
  const [page, setPage] = useState(startPage);
  const [keyVersion, setKeyVersion] = useState(0);
  const [models, setModels] = useState<string[]>([]);
  const [modelStatus, setModelStatus] = useState("");
  const [testStatus, setTestStatus] = useState("");
  const [notificationAccess, setNotificationAccess] = useState(() => hasNativeNotificationAccess());

  useEffect(() => setPage(startPage), [startPage]);

  useEffect(() => {
    if (page !== "permissions") return;
    const refresh = () => setNotificationAccess(hasNativeNotificationAccess());
    refresh();
    const interval = window.setInterval(refresh, 1000);
    return () => window.clearInterval(interval);
  }, [page]);

  useEffect(() => {
    const refresh = () => setKeyVersion((v) => v + 1);
    window.addEventListener("skydive-keys-changed", refresh);
    return () => window.removeEventListener("skydive-keys-changed", refresh);
  }, []);

  useEffect(() => {
    if (page !== "ai") return;
    let current = true;
    setModels([]);
    setTestStatus("");
    if (!hasAIKey(settings.aiProvider)) {
      setModelStatus("Add your API key to see the models");
      return;
    }
    setModelStatus("Loading models from the provider...");
    listModels(settings.aiProvider)
      .then((list) => {
        if (!current) return;
        setModels(list);
        setModelStatus(list.length ? "" : "No chat models found for this key");
      })
      .catch((err) => current && setModelStatus(err.message));
    return () => {
      current = false;
    };
  }, [page, settings.aiProvider, keyVersion]);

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

  const test = async () => {
    setTestStatus("Testing...");
    const result = await testAIProviderConnection(settings.aiProvider, settings.aiModel);
    setTestStatus(result.message);
  };

  const choices = <T extends string>(
    options: Array<[T, string]>,
    selected: T,
    select: (value: T) => void
  ) =>
    options.map(([value, label]) => (
      <Row key={value} title={label} onClick={() => select(value)} end={<Radio checked={selected === value} />} />
    ));

  const title = PAGES.find((p) => p.id === page)?.label ?? "Settings";

  return (
    <div className="flex flex-col h-full bg-[#FFFFFF] text-[#171717]">
      <header className="flex items-center gap-3 px-2 py-3 shrink-0">
        <button
          type="button"
          onClick={() => (page && !startPage ? setPage("") : onBack())}
          aria-label="Back"
          className="w-11 h-11 rounded-full flex items-center justify-center active:bg-[#F0F0F0]"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[22px]">{title}</h1>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto pb-8 skydive-scroll">
        {!page &&
          PAGES.map((p) => <Row key={p.id} title={p.label} summary={p.summary} onClick={() => setPage(p.id)} />)}

        {page === "general" && (
          <>
            <label className="block px-5 py-3">
              <span className="block text-[16px]">Your name</span>
              <input
                type="text"
                value={settings.userName}
                onChange={(e) => onUpdate({ ...settings, userName: e.target.value })}
                className="w-full border-b border-[#737373] py-1.5 text-[15px] focus:outline-none focus:border-[#171717]"
              />
            </label>
            <Header>Clock</Header>
            {choices([["12h", "12-hour"], ["24h", "24-hour"]], settings.timeFormat, (timeFormat) =>
              onUpdate({ ...settings, timeFormat })
            )}
            <Header>Temperature</Header>
            {choices([["C", "Celsius (\u00b0C)"], ["F", "Fahrenheit (\u00b0F)"]], settings.tempUnit, (tempUnit) =>
              onUpdate({ ...settings, tempUnit })
            )}
            {window.NativeLauncher?.openDefaultLauncherSettings && (
              <>
                <Header>Home screen</Header>
                <Row
                  title="Default home app"
                  summary="Choose SkyDive as your launcher"
                  onClick={() => window.NativeLauncher?.openDefaultLauncherSettings?.()}
                />
              </>
            )}
          </>
        )}

        {page === "appearance" && (
          <>
            <Header>Theme</Header>
            {choices([["split", "Split"], ["light", "Light"], ["dark", "Dark"]], settings.themeMode, (themeMode) =>
              onUpdate({ ...settings, themeMode })
            )}
            <Header>Wallpaper and layout</Header>
            <Toggle title="Corner dots" checked={settings.showDots} onChange={(showDots) => onUpdate({ ...settings, showDots })} />
            <Toggle
              title="Black and white wallpapers"
              checked={settings.monochromeWallpaper}
              onChange={(monochromeWallpaper) => onUpdate({ ...settings, monochromeWallpaper })}
            />
            <Toggle
              title="Compact shortcuts"
              summary="Classic layout only"
              checked={settings.compactShortcuts}
              onChange={(compactShortcuts) => onUpdate({ ...settings, compactShortcuts })}
            />
            <Header>Wallpaper collection</Header>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 px-4 pb-4">
              {WALLPAPER_OPTIONS.map((wallpaper) => (
                <button
                  key={wallpaper.id}
                  type="button"
                  onClick={() => onUpdate({ ...settings, wallpaperId: wallpaper.id })}
                  aria-pressed={settings.wallpaperId === wallpaper.id}
                  className={`overflow-hidden rounded-xl border text-left ${settings.wallpaperId === wallpaper.id ? "border-[#171717] ring-1 ring-[#171717]" : "border-[#E5E5E5]"}`}
                >
                  {wallpaper.imageUrl ? (
                    <img src={wallpaper.imageUrl} alt="" className="h-20 w-full object-cover" />
                  ) : (
                    <div className="h-20 w-full flex"><div className="w-2/3 bg-[#F5F5F5]" /><div className="flex-1 bg-[#171717]" /></div>
                  )}
                  <span className="block px-2 py-1.5 text-[11px] font-semibold truncate">{wallpaper.name}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {page === "keyboard" && (
          <>
            <div className="px-3 py-2">
              <BuiltInKeypad layout={kp} previewMode onKey={() => {}} onBackspace={() => {}} onEnter={() => {}} />
            </div>
            <Slider title="Key height" value={kp.keyHeightPx} label={`${kp.keyHeightPx}px`} min={32} max={60} step={1} onChange={(keyHeightPx) => updateKp({ keyHeightPx })} />
            <Slider title="Row spacing" value={kp.rowSpacingPx} label={`${kp.rowSpacingPx}px`} min={0} max={14} step={1} onChange={(rowSpacingPx) => updateKp({ rowSpacingPx })} />
            <Slider title="Key gap" value={kp.keySpacingPx} label={`${kp.keySpacingPx}px`} min={0} max={8} step={1} onChange={(keySpacingPx) => updateKp({ keySpacingPx })} />
            <Slider title="Bottom space" value={kp.bottomPaddingPx} label={`${kp.bottomPaddingPx}px`} min={4} max={48} step={2} onChange={(bottomPaddingPx) => updateKp({ bottomPaddingPx })} />
            <Slider title="Letter size" value={kp.fontSizePx} label={`${kp.fontSizePx}px`} min={15} max={26} step={1} onChange={(fontSizePx) => updateKp({ fontSizePx })} />
            <Row title="Reset to default" onClick={() => onUpdate({ ...settings, keypadLayout: { ...DEFAULT_KEYPAD_LAYOUT } })} />
          </>
        )}

        {page === "ai" && (
          <>
            <Header>Provider</Header>
            {PROVIDERS.map((p) => (
              <Row
                key={p.id}
                title={p.label}
                summary={hasAIKey(p.id) ? "Key saved" : "No key"}
                onClick={() => onUpdate({ ...settings, aiProvider: p.id, aiModel: "" })}
                end={<Radio checked={settings.aiProvider === p.id} />}
              />
            ))}
            <Header>Account</Header>
            <Row
              title="API key"
              summary="Encrypted on this phone. Tap to add, change or remove."
              onClick={() => {
                if (!editAIKey(settings.aiProvider)) setTestStatus("Add your key inside the Android app.");
              }}
            />
            <Row title="Test connection" summary={testStatus} onClick={test} />
            <Header>Model</Header>
            {modelStatus && <p className="px-5 py-2 text-[13.5px] text-[#737373]">{modelStatus}</p>}
            {choices(
              models.map((m) => [m, m] as [string, string]),
              settings.aiModel,
              (aiModel) => {
                rememberModel(settings.aiProvider, aiModel);
                onUpdate({ ...settings, aiModel });
              }
            )}
          </>
        )}

        {page === "voice" && (
          <>
            <Toggle title="Spoken replies" checked={settings.voiceEnabled} onChange={(voiceEnabled) => onUpdate({ ...settings, voiceEnabled })} />
            <Slider title="Speed" value={settings.voiceRate} label={`${settings.voiceRate.toFixed(1)}x`} min={0.7} max={1.4} step={0.1} onChange={(voiceRate) => onUpdate({ ...settings, voiceRate })} />
            <Slider title="Volume" value={settings.voiceVolume} label={`${Math.round(settings.voiceVolume * 100)}%`} min={0.1} max={1} step={0.1} onChange={(voiceVolume) => onUpdate({ ...settings, voiceVolume })} />
          </>
        )}

        {page === "permissions" && (
          <>
            <div className="mx-4 mt-2 rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] p-3">
              <p className="text-[12px] font-semibold">Your data stays under your control</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#737373]">
                These switches record which features you want to use. They do not grant Android permissions by themselves. Android will show its own system permission prompt when a supported feature first needs access. You can deny access at any time.
              </p>
            </div>
            {hasNativeNotificationFeature() && <div className="mx-4 my-3 rounded-xl border border-[#E5E5E5] p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold">Notification access</p>
                  <p className="text-[11px] text-[#737373] mt-1">{notificationAccess ? "Enabled. Recent notification content is stored locally on this device." : "Off. Enable only if you want SkyDive to show notifications from other apps."}</p>
                </div>
                <button type="button" onClick={openNativeNotificationAccessSettings} className="shrink-0 px-3 py-2 rounded-full bg-[#171717] text-white text-[11px] font-semibold">Open Android settings</button>
              </div>
            </div>}
            {([
              ["camera", "Camera", "Used only when you open Camera and start a preview."],
              ["microphone", "Microphone", "Used for voice capture after you start a voice feature."],
              ["contacts", "Contacts", "Used by Call and Message after you approve Android contact access."],
              ["location", "Location", "Used only by supported location-aware features after system approval."],
            ] as const).map(([key, label, summary]) => (
              <Toggle
                key={key}
                title={label}
                summary={summary}
                checked={settings.permissions[key]}
                onChange={(next) => onUpdate({ ...settings, permissions: { ...settings.permissions, [key]: next } })}
              />
            ))}
          </>
        )}

        {page === "about" && <UpdateButton variant="settings" />}

        {page === "about" && (
          <>
            <Row title="App name" summary="SkyDive" />
            <Row title="Version" summary="1.0.0" />
          </>
        )}
      </main>
    </div>
  );
};
