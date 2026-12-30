// Focus mode, time-of-day app suggestions and app folders. All of it stays on the phone.
import { useEffect, useState } from "react";

export interface Focus {
  until: number;
  apps: string[];
}
export interface AppFolder {
  name: string;
  apps: string[];
}
export type Daypart = "morning" | "afternoon" | "evening" | "night";

const KEYS = {
  focus: "skydive_focus_v1",
  usage: "skydive_daypart_usage_v1",
  folders: "skydive_app_folders_v1",
  suggest: "skydive_smart_home_v1",
};
const CHANGED = "skydive-smart-changed";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export const getFocus = () => read<Focus>(KEYS.focus, { until: 0, apps: [] });
export const focusActive = (now = Date.now()) => getFocus().until > now;
export const startFocus = (minutes: number, apps: string[]) => write(KEYS.focus, { until: Date.now() + minutes * 60_000, apps });
export const stopFocus = () => write(KEYS.focus, { ...getFocus(), until: 0 });
export const saveFocusApps = (apps: string[]) => write(KEYS.focus, { ...getFocus(), apps });
export const isPaused = (packageName: string) => focusActive() && getFocus().apps.includes(packageName);

export const daypart = (date = new Date()): Daypart => {
  const h = date.getHours();
  return h >= 5 && h < 12 ? "morning" : h >= 12 && h < 17 ? "afternoon" : h >= 17 && h < 22 ? "evening" : "night";
};

type Usage = Partial<Record<Daypart, Record<string, number>>>;

function record(packageName: string) {
  const usage = read<Usage>(KEYS.usage, {});
  const part = daypart();
  usage[part] = { ...usage[part], [packageName]: (usage[part]?.[packageName] ?? 0) + 1 };
  write(KEYS.usage, usage);
}

export const suggestedApps = (count = 4): string[] =>
  Object.entries(read<Usage>(KEYS.usage, {})[daypart()] ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([pkg]) => pkg);

export const suggestionsOn = () => read(KEYS.suggest, true);
export const setSuggestionsOn = (on: boolean) => write(KEYS.suggest, on);
export const forgetUsage = () => write(KEYS.usage, {});

export const getFolders = () => read<AppFolder[]>(KEYS.folders, []);
export const saveFolders = (folders: AppFolder[]) => write(KEYS.folders, folders);

/** Every app launch goes through here. During focus a paused app shows the focus screen instead. */
export function openApp(packageName: string, ignoreFocus = false): boolean {
  if (!ignoreFocus && isPaused(packageName)) {
    window.dispatchEvent(new CustomEvent("skydive-focus-block", { detail: packageName }));
    return true;
  }
  const opened = window.NativeLauncher?.launchPackage?.(packageName) ?? false;
  if (opened) record(packageName);
  return opened;
}

/** Re-renders when any of the settings above change, and once a minute for the clock. */
export function useSmart(): void {
  const [, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    window.addEventListener(CHANGED, bump);
    const timer = window.setInterval(bump, 60_000);
    return () => {
      window.removeEventListener(CHANGED, bump);
      window.clearInterval(timer);
    };
  }, []);
}
