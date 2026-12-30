import { openApp } from "./smart";
import { bridgeToken } from "./bridgeToken";
/**
 * Thin runtime bridge connecting the web launcher UI to the native Android APK
 * wrapper (`window.NativeLauncher`) when installed on device. Gracefully falls
 * back to real web URLs / localStorage usage tracking in browser preview.
 */

export interface NativeAppInfo {
  packageName: string;
  label: string;
  category?: string;
}

export interface NativeLauncherBridge {
  isNative?: () => boolean;
  launchPackage?: (packageName: string) => boolean;
  openIntent?: (uri: string) => boolean;
  listInstalledApps?: () => string; // JSON array of NativeAppInfo
  listGoogleApps?: () => string; // JSON array of NativeAppInfo
  dial?: (number: string) => boolean;
  composeSms?: (recipient: string, body: string) => boolean;
  vibrate?: (ms: number) => void;
  claimToken?: () => string;
  hasAIKey?: (provider: string) => boolean;
  editAIKey?: (token: string, provider: string) => void;
  aiModels?: (token: string, provider: string, requestId: string) => void;
  aiRequest?: (token: string, provider: string, body: string, requestId: string) => void;
  saveFile?: (base64: string, fileName: string, mimeType: string) => boolean;
  hasContactsPermission?: () => boolean;
  requestContactsPermission?: () => boolean;
  listContacts?: (token: string) => string;
  openNotificationAccessSettings?: () => void;
  hasNotificationAccess?: () => boolean;
  listNotifications?: (token: string) => string;
  hasNotificationFeature?: () => boolean;
  versionCode?: () => number;
  isPlayBuild?: () => boolean;
  aiImage?: (token: string, provider: string, model: string, body: string, requestId: string) => void;
  installUpdate?: (token: string) => void;
  clearNotifications?: (token: string) => boolean;
  dismissNotification?: (token: string, id: string) => boolean;
  batteryLevel?: () => number;
  openDefaultLauncherSettings?: () => void;
}

declare global {
  interface Window {
    NativeLauncher?: NativeLauncherBridge;
    __skydiveAIResult?: (id: string, status: number, base64Body: string) => void;
  }
}

export function isNativeAndroid(): boolean {
  try {
    return Boolean(window.NativeLauncher && typeof window.NativeLauncher.launchPackage === "function");
  } catch {
    return false;
  }
}

export interface GoogleAppEntry {
  id: string;
  label: string;
  packageName: string;
  url: string;
}

export const GOOGLE_APPS_CATALOG: GoogleAppEntry[] = [
  { id: "gmail", label: "Gmail", packageName: "com.google.android.gm", url: "https://mail.google.com" },
  { id: "calendar", label: "Calendar", packageName: "com.google.android.calendar", url: "https://calendar.google.com" },
  { id: "location", label: "Maps", packageName: "com.google.android.apps.maps", url: "https://maps.google.com" },
  { id: "playstore", label: "Play Store", packageName: "com.android.vending", url: "https://play.google.com/store" },
  { id: "chrome", label: "Chrome", packageName: "com.android.chrome", url: "https://www.google.com" },
  { id: "youtube", label: "YouTube", packageName: "com.google.android.youtube", url: "https://m.youtube.com" },
  { id: "drive", label: "Drive", packageName: "com.google.android.apps.docs", url: "https://drive.google.com" },
  { id: "docs", label: "Docs", packageName: "com.google.android.apps.docs.editors.docs", url: "https://docs.google.com" },
  { id: "sheets", label: "Sheets", packageName: "com.google.android.apps.docs.editors.sheets", url: "https://sheets.google.com" },
  { id: "photos", label: "Photos", packageName: "com.google.android.apps.photos", url: "https://photos.google.com" },
  { id: "meet", label: "Meet", packageName: "com.google.android.apps.tachyon", url: "https://meet.google.com" },
  { id: "keep", label: "Keep", packageName: "com.google.android.keep", url: "https://keep.google.com" },
  { id: "translate", label: "Translate", packageName: "com.google.android.apps.translate", url: "https://translate.google.com" },
  { id: "news", label: "News", packageName: "com.google.android.apps.magazines", url: "https://news.google.com" },
];

let appCache: { at: number; apps: NativeAppInfo[] } | null = null;
/** Listing apps is slow on Android, and search asks on every keystroke. */
export function getInstalledDeviceApps(): NativeAppInfo[] {
  if (appCache && Date.now() - appCache.at < 60_000) return appCache.apps;
  const apps = readInstalledApps();
  if (apps.length) appCache = { at: Date.now(), apps };
  return apps;
}

function readInstalledApps(): NativeAppInfo[] {
  try {
    const raw = window.NativeLauncher?.listInstalledApps?.();
    const parsed = raw ? JSON.parse(raw) as NativeAppInfo[] : [];
    return Array.isArray(parsed) ? parsed.filter((app) => app.packageName && app.label) : [];
  } catch {
    return [];
  }
}

export function getDeviceGoogleApps(): GoogleAppEntry[] {
  try {
    if (window.NativeLauncher?.listGoogleApps) {
      const raw = window.NativeLauncher.listGoogleApps();
      const parsed = JSON.parse(raw) as NativeAppInfo[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((app) => {
          const known = GOOGLE_APPS_CATALOG.find((g) => g.packageName === app.packageName);
          return {
            id: known?.id || app.packageName,
            label: app.label || known?.label || app.packageName,
            packageName: app.packageName,
            url: known?.url || `https://play.google.com/store/apps/details?id=${encodeURIComponent(app.packageName)}`,
          };
        });
      }
    }
  } catch {
    // Fall back to curated catalog when running outside APK
  }
  return [];
}

export function launchNativeOrWeb(packageName: string, fallbackUrl: string): boolean {
  try {
    if (window.NativeLauncher?.launchPackage) {
      const ok = openApp(packageName);
      if (ok) return true;
    }
  } catch {
    // Fallback below
  }
  // In the installed launcher, an unavailable package is an unavailable app.
  // Only browser previews may use the corresponding web destination.
  if (!isNativeAndroid() && typeof window !== "undefined" && fallbackUrl) {
    window.open(fallbackUrl, "_blank", "noopener,noreferrer");
    return true;
  }
  return false;
}

// Persistent real app usage tracking for A-Z / Most Used / Recent sorting
const USAGE_STORAGE_KEY = "launcher_app_usage_v1";

export interface AppUsageRecord {
  count: number;
  lastUsed: number;
}

export function loadAppUsage(): Record<string, AppUsageRecord> {
  try {
    const raw = localStorage.getItem(USAGE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, AppUsageRecord>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function recordAppLaunch(appId: string): Record<string, AppUsageRecord> {
  const current = loadAppUsage();
  const prev = current[appId] || { count: 0, lastUsed: 0 };
  const next: Record<string, AppUsageRecord> = {
    ...current,
    [appId]: {
      count: prev.count + 1,
      lastUsed: Date.now(),
    },
  };
  try {
    localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}


export function hasNativeNotificationFeature(): boolean {
  return window.NativeLauncher?.hasNotificationFeature?.() ?? false;
}

export function hasNativeContactsPermission(): boolean {
  try { return window.NativeLauncher?.hasContactsPermission?.() ?? false; } catch { return false; }
}

export function requestNativeContactsPermission(): boolean {
  try { return window.NativeLauncher?.requestContactsPermission?.() ?? false; } catch { return false; }
}

type NativeContact = { id: string; name: string; phone: string; role: string; lastContacted: string };
let contactCache: { at: number; contacts: NativeContact[] } | null = null;
export function getNativeContacts(): NativeContact[] {
  if (contactCache && Date.now() - contactCache.at < 30_000) return contactCache.contacts;
  const contacts = readNativeContacts();
  if (contacts.length) contactCache = { at: Date.now(), contacts };
  return contacts;
}

function readNativeContacts(): NativeContact[] {
  try {
    const raw = window.NativeLauncher?.listContacts?.(bridgeToken);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export function hasNativeNotificationAccess(): boolean {
  try { return window.NativeLauncher?.hasNotificationAccess?.() ?? false; } catch { return false; }
}

export function openNativeNotificationAccessSettings(): void {
  try { window.NativeLauncher?.openNotificationAccessSettings?.(); } catch { /* permission settings unavailable */ }
}

export function getNativeNotifications(): Array<{ id: string; app: string; title: string; body: string; time: number; unread: boolean }> {
  try {
    const raw = window.NativeLauncher?.listNotifications?.(bridgeToken);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export function dialNativeNumber(number: string): boolean {
  try { return window.NativeLauncher?.dial?.(number) ?? false; } catch { return false; }
}
export function composeNativeSms(number: string, body: string): boolean {
  try { return window.NativeLauncher?.composeSms?.(number, body) ?? false; } catch { return false; }
}
export function openNativeIntent(uri: string): boolean {
  try { return window.NativeLauncher?.openIntent?.(uri) ?? false; } catch { return false; }
}

export function getNativeBatteryLevel(): number | null {
  try {
    const level = window.NativeLauncher?.batteryLevel?.() ?? -1;
    return Number.isInteger(level) && level >= 0 && level <= 100 ? level : null;
  } catch { return null; }
}

export function launchInstalledApp(packageName: string): boolean {
  try {
    if (!packageName.trim()) return false;
    return openApp(packageName) ?? false;
  } catch { return false; }
}

export function clearNativeNotifications(): boolean {
  try { return window.NativeLauncher?.clearNotifications?.(bridgeToken) ?? false; } catch { return false; }
}

export function dismissNativeNotification(id: string): boolean {
  try { return window.NativeLauncher?.dismissNotification?.(bridgeToken, id) ?? false; } catch { return false; }
}
