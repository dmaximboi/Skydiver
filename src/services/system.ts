// Android features: AI notifications, alarms, calendar, email drafts and things shared into SkyDive.
import { bridgeToken } from "./bridgeToken";

interface NativeSystem {
  notify: (token: string, title: string, body: string, conversationId: string) => void;
  requestNotifications: (token: string) => void;
  canNotify: () => boolean;
  setAlarm: (token: string, id: string, at: number, title: string, body: string) => void;
  cancelAlarm: (token: string, id: string) => void;
  hasCalendar: () => boolean;
  requestCalendar: (token: string) => void;
  listEvents: (token: string, from: number, to: number) => string;
  createEvent: (token: string, title: string, start: number, end: number, notes: string, location: string) => boolean;
  emailDraft: (token: string, to: string, subject: string, body: string) => boolean;
  takeShared: (token: string) => string;
  takeOpenConversation: (token: string) => string;
}

declare global {
  interface Window {
    NativeSystem?: NativeSystem;
  }
}

export const system = {
  available: () => Boolean(window.NativeSystem),
  notify: (title: string, body: string, conversationId = "") =>
    window.NativeSystem?.notify(bridgeToken, title, body.slice(0, 400), conversationId),
  canNotify: () => window.NativeSystem?.canNotify() ?? false,
  requestNotifications: () => window.NativeSystem?.requestNotifications(bridgeToken),
  setAlarm: (id: string, at: number, title: string, body: string) =>
    window.NativeSystem?.setAlarm(bridgeToken, id, at, title, body),
  cancelAlarm: (id: string) => window.NativeSystem?.cancelAlarm(bridgeToken, id),
  hasCalendar: () => window.NativeSystem?.hasCalendar() ?? false,
  requestCalendar: () => window.NativeSystem?.requestCalendar(bridgeToken),
  listEvents(days: number): Array<{ title: string; start: number; end: number; location: string }> {
    const from = Date.now();
    return JSON.parse(window.NativeSystem?.listEvents(bridgeToken, from, from + days * 86_400_000) || "[]");
  },
  createEvent: (title: string, start: number, end: number, notes: string, location: string) =>
    window.NativeSystem?.createEvent(bridgeToken, title, start, end, notes, location) ?? false,
  emailDraft(to: string, subject: string, body: string): boolean {
    if (window.NativeSystem) return window.NativeSystem.emailDraft(bridgeToken, to, subject, body);
    window.open(`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    return true;
  },
  takeShared(): { text: string; files: Array<{ name: string; type: string; base64: string }> } | null {
    const raw = window.NativeSystem?.takeShared(bridgeToken);
    return raw ? JSON.parse(raw) : null;
  },
  takeOpenConversation: () => window.NativeSystem?.takeOpenConversation(bridgeToken) || "",
};
