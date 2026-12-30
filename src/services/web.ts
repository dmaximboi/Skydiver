// The web, fetched from this phone. The APK fetches natively (no CORS); browsers can only reach open APIs.
import { bridgeToken } from "./bridgeToken";

interface NativeWeb {
  fetch: (token: string, url: string, id: string, binary: boolean) => void;
}

declare global {
  interface Window {
    NativeWeb?: NativeWeb;
    __skydiveWeb?: (id: string, status: number, contentType: string, base64: string) => void;
  }
}

const pending = new Map<string, (status: number, type: string, base64: string) => void>();
window.__skydiveWeb = (id, status, type, base64) => {
  pending.get(id)?.(status, type, base64);
  pending.delete(id);
};

const toText = (base64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));

function nativeFetch(url: string, binary: boolean): Promise<{ type: string; base64: string }> {
  return new Promise((resolve, reject) => {
    const id = `w${Date.now()}_${Math.random().toString(36).slice(2)}`;
    pending.set(id, (status, type, base64) =>
      status >= 200 && status < 300
        ? resolve({ type, base64 })
        : reject(new Error(status ? `The site returned HTTP ${status}.` : "Could not reach the site."))
    );
    window.NativeWeb!.fetch(bridgeToken, url, id, binary);
  });
}

export async function fetchText(url: string): Promise<string> {
  if (window.NativeWeb) return toText((await nativeFetch(url, false)).base64);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`The site returned HTTP ${res.status}.`);
  return res.text();
}

export async function fetchImageBlob(url: string): Promise<Blob> {
  if (window.NativeWeb) {
    const { type, base64 } = await nativeFetch(url, true);
    return new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type });
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`The image returned HTTP ${res.status}.`);
  return res.blob();
}

export interface WebResult {
  title: string;
  url: string;
  snippet: string;
}

const plain = (html: string) => new DOMParser().parseFromString(html, "text/html").body.textContent?.trim() || "";

export async function searchWeb(query: string): Promise<WebResult[]> {
  if (window.NativeWeb) {
    try {
      const html = await fetchText(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`);
      const page = new DOMParser().parseFromString(html, "text/html");
      const results = [...page.querySelectorAll(".result")]
        .map((node) => {
          const link = node.querySelector<HTMLAnchorElement>("a.result__a");
          const href = link?.getAttribute("href") || "";
          const wrapped = href.match(/[?&]uddg=([^&]+)/);
          return {
            title: link?.textContent?.trim() || "",
            url: wrapped ? decodeURIComponent(wrapped[1]) : href,
            snippet: node.querySelector(".result__snippet")?.textContent?.trim() || "",
          };
        })
        .filter((r) => r.title && r.url.startsWith("http") && !r.url.includes("duckduckgo.com/y.js"))
        .slice(0, 8);
      if (results.length) return results;
    } catch {
      // Fall back to Wikipedia below.
    }
  }
  const data = JSON.parse(
    await fetchText(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=6&srsearch=${encodeURIComponent(query)}`
    )
  );
  return (data.query?.search ?? []).map((r: { title: string; snippet: string }) => ({
    title: r.title,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, "_"))}`,
    snippet: plain(r.snippet),
  }));
}

export async function readPage(url: string): Promise<string> {
  const page = new DOMParser().parseFromString(await fetchText(url), "text/html");
  page.querySelectorAll("script,style,noscript,nav,header,footer,aside,form,svg").forEach((n) => n.remove());
  const main = page.querySelector("article") || page.querySelector("main") || page.body;
  const text = [...main.querySelectorAll("h1,h2,h3,p,li,td")]
    .map((n) => n.textContent?.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
  return (text || main.textContent || "").slice(0, 8000);
}

export interface FoundImage {
  url: string;
  title: string;
  credit: string;
}

/** Openly licensed pictures from Wikimedia Commons. */
export async function searchImages(query: string): Promise<FoundImage[]> {
  const data = JSON.parse(
    await fetchText(
      "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6" +
        `&gsrlimit=8&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}` +
        "&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1024"
    )
  );
  return Object.values<any>(data.query?.pages ?? {})
    .map((p) => ({
      url: p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url || "",
      title: p.title.replace(/^File:|\.\w+$/g, ""),
      credit: plain(p.imageinfo?.[0]?.extmetadata?.Artist?.value || "") || "Wikimedia Commons",
    }))
    .filter((i) => i.url);
}
