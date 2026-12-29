import { useEffect, useState } from "react";
import type { IndexedFileMetadata, SkyDivePhoto } from "../types/skydive";
import { bridgeToken } from "./bridgeToken";

export type PermissionName = "media" | "contacts" | "microphone" | "camera" | "location";
export type PermissionStatus = Record<PermissionName, boolean>;

interface NativeDevice {
  status: () => string;
  request: (token: string, name: string) => void;
  appSettings: (token: string) => void;
  listMedia: (token: string) => string;
  openMedia: (token: string, kind: string, id: string, mime: string) => void;
}

declare global {
  interface Window {
    NativeDevice?: NativeDevice;
  }
}

export interface DeviceMedia {
  kind: "photos" | "videos" | "audio";
  id: string;
  name: string;
  size: number;
  date: number;
  mime: string;
}

export const hasDevice = () => Boolean(window.NativeDevice);

function readStatus(): PermissionStatus | null {
  try {
    return window.NativeDevice ? JSON.parse(window.NativeDevice.status()) : null;
  } catch {
    return null;
  }
}

function readMedia(): DeviceMedia[] {
  try {
    return JSON.parse(window.NativeDevice?.listMedia(bridgeToken) || "[]");
  } catch {
    return [];
  }
}

export const requestPermission = (name: PermissionName) => window.NativeDevice?.request(bridgeToken, name);
export const openAppSettings = () => window.NativeDevice?.appSettings(bridgeToken);

/** Live permission state and media list; refreshes after a prompt and when the app resumes. */
export function useDevice() {
  const [status, setStatus] = useState<PermissionStatus | null>(readStatus);
  const [media, setMedia] = useState<DeviceMedia[]>([]);
  useEffect(() => {
    const refresh = () => {
      const next = readStatus();
      setStatus((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      const files = next?.media ? readMedia() : [];
      setMedia((prev) => (JSON.stringify(prev) === JSON.stringify(files) ? prev : files));
    };
    refresh();
    window.addEventListener("skydive-permissions", refresh);
    return () => window.removeEventListener("skydive-permissions", refresh);
  }, []);
  return { status, media };
}

const day = (ms: number) => new Date(ms).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });

export function toPhotos(media: DeviceMedia[]): SkyDivePhoto[] {
  return media
    .filter((m) => m.kind === "photos")
    .map((m) => ({
      id: `dev-photos-${m.id}`,
      title: m.name,
      dateLabel: day(m.date),
      category: "Photo",
      resolution: "On this phone",
      cameraMeta: `${(m.size / 1048576).toFixed(2)} MB`,
      dataUrl: `/device/photos/${m.id}`,
    }));
}

export function toIndexedFiles(media: DeviceMedia[]): IndexedFileMetadata[] {
  return media.map((m) => ({
    id: `dev-${m.kind}-${m.id}`,
    name: m.name,
    extension: m.name.includes(".") ? m.name.split(".").pop()!.toLowerCase() : "",
    mimeType: m.mime,
    sizeBytes: m.size,
    createdAt: day(m.date),
    updatedAt: day(m.date),
    uri: `device:${m.kind}/${m.id}`,
    sourceFolder: "Phone media",
    category: m.kind === "audio" ? "audio" : m.kind === "videos" ? "videos" : "images",
    origin: "indexed",
  }));
}

export function openDeviceFile(file: IndexedFileMetadata) {
  const [, kind, id] = file.id.split("-");
  window.NativeDevice?.openMedia(bridgeToken, kind, id, file.mimeType);
}
