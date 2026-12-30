// Pictures are too big for localStorage, so they live in IndexedDB and are referenced by id.
import { useEffect, useState } from "react";

const memory = new Map<string, string>();
let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const open = indexedDB.open("skydive_blobs", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("images");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  return dbPromise;
}

export async function saveImage(dataUrl: string): Promise<string> {
  const id = `img_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  memory.set(id, dataUrl);
  try {
    const store = (await db()).transaction("images", "readwrite");
    store.objectStore("images").put(dataUrl, id);
    await new Promise((resolve) => (store.oncomplete = store.onerror = resolve));
  } catch {
    // Without IndexedDB the picture lasts until the app restarts.
  }
  return id;
}

export async function loadImage(id: string): Promise<string> {
  const cached = memory.get(id);
  if (cached) return cached;
  try {
    const request = (await db()).transaction("images").objectStore("images").get(id);
    const value = await new Promise<string>((resolve) => {
      request.onsuccess = () => resolve((request.result as string) || "");
      request.onerror = () => resolve("");
    });
    if (value) memory.set(id, value);
    return value;
  } catch {
    return "";
  }
}

export function useImage(id: string): string {
  const [url, setUrl] = useState(memory.get(id) || "");
  useEffect(() => {
    let current = true;
    loadImage(id).then((value) => current && setUrl(value));
    return () => {
      current = false;
    };
  }, [id]);
  return url;
}

/** Shrinks a picture so it is cheap to store and to send to the AI. */
export async function downscaleImage(source: Blob, max = 1280): Promise<string> {
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}
