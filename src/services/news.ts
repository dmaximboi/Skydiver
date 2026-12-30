import { apiUrl } from "./apiUrl";
import { mergeNews, NEWS_FEEDS, parseFeed, type NewsFeed, type NewsItem } from "./newsCore";
import { fetchText } from "./web";

const CUSTOM_KEY = "skydive_news_sources_v1";

export function loadCustomFeeds(): NewsFeed[] {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]");
  } catch {
    return [];
  }
}

export function saveCustomFeeds(feeds: NewsFeed[]): void {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(feeds));
  } catch {
    // Storage unavailable.
  }
  cache = null;
}

let cache: { at: number; items: NewsItem[] } | null = null;

export async function loadNews(force = false): Promise<NewsItem[]> {
  if (!force && cache && Date.now() - cache.at < 5 * 60_000) return cache.items;
  let items: NewsItem[] = [];
  if (window.NativeWeb) {
    const results = await Promise.allSettled(
      [...NEWS_FEEDS, ...loadCustomFeeds()].map(async (feed) => parseFeed(await fetchText(feed.url), feed))
    );
    items = mergeNews(results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])));
  } else {
    const res = await fetch(apiUrl("/api/news"));
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Unable to load the news.");
    items = data.articles || [];
  }
  if (!items.length) throw new Error("Could not load any news. Check your internet.");
  cache = { at: Date.now(), items };
  return items;
}
