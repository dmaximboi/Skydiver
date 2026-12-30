// Feed list and parser shared by the phone and the web server, so it avoids browser-only APIs.
export interface NewsFeed {
  url: string;
  category: string;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  feedId: string;
  url: string;
  image?: string;
  publishedAt: string;
  time: number;
  category: string;
}

const bbc = (path: string, category: string) => ({ url: `https://feeds.bbci.co.uk/${path}/rss.xml`, category });

export const NEWS_FEEDS: NewsFeed[] = [
  bbc("news/world", "World"),
  { url: "https://www.aljazeera.com/xml/rss/all.xml", category: "World" },
  { url: "https://feeds.npr.org/1001/rss.xml", category: "World" },
  bbc("news/world/africa", "Africa"),
  { url: "https://www.africanews.com/feed/rss", category: "Africa" },
  { url: "https://www.premiumtimesng.com/feed", category: "Nigeria" },
  { url: "https://punchng.com/feed/", category: "Nigeria" },
  { url: "https://www.vanguardngr.com/feed/", category: "Nigeria" },
  bbc("news/business", "Business"),
  { url: "https://feeds.npr.org/1006/rss.xml", category: "Business" },
  bbc("news/politics", "Politics"),
  bbc("news/technology", "Tech"),
  { url: "https://feeds.arstechnica.com/arstechnica/technology-lab", category: "Tech" },
  bbc("news/science_and_environment", "Science"),
  { url: "https://www.sciencedaily.com/rss/top/science.xml", category: "Science" },
  bbc("news/health", "Health"),
  bbc("news/education", "Education"),
  bbc("sport", "Sport"),
  { url: "https://www.espn.com/espn/rss/soccer/news", category: "Sport" },
  bbc("news/entertainment_and_arts", "Entertainment"),
];

export const NEWS_CATEGORIES = [...new Set(NEWS_FEEDS.map((f) => f.category))];

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: ",", ndash: "-", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”" };

const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole;
    const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });

function clean(raw: string): string {
  return decode(decode(raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")).replace(/<[^>]+>/g, " "))
    .replace(/\s*—\s*/g, ", ")
    .replace(/The post .{0,300}? appeared first on .*$/i, "")
    .replace(/(Continue reading|Read more)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

const tag = (block: string, name: string) =>
  block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"))?.[1] ?? "";

/** Cuts on a sentence or word, never mid-word. */
function shorten(text: string, max = 420): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentence = cut.lastIndexOf(". ");
  return sentence > max * 0.5 ? cut.slice(0, sentence + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

const httpUrl = (raw: string) => (/^https?:\/\/\S+$/i.test(raw) ? raw : "");

export function parseFeed(xml: string, feed: NewsFeed): NewsItem[] {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  return blocks.map((block) => {
    const title = clean(tag(block, "title"));
    const body = tag(block, "description") || tag(block, "summary") || tag(block, "content");
    const url = httpUrl(clean(tag(block, "link"))) || httpUrl(decode(block.match(/<link[^>]*href="([^"]+)"/i)?.[1] || ""));
    const image =
      block.match(/<(?:media:thumbnail|media:content|enclosure)[^>]*url="(https:[^"]+\.(?:jpe?g|png|webp)[^"]*)"/i)?.[1] ||
      block.match(/<img[^>]*src="(https:[^"]+)"/i)?.[1];
    const time = Date.parse(clean(tag(block, "pubDate") || tag(block, "published") || tag(block, "updated"))) || 0;
    return {
      id: url || title,
      title,
      summary: shorten(clean(tag(block, "content:encoded") && clean(body).length < 80 ? tag(block, "content:encoded") : body)),
      source: "",
      feedId: feed.url,
      url,
      image: image ? decode(image) : undefined,
      publishedAt: "",
      time,
      category: feed.category,
    };
  }).filter((a) => a.title);
}

/** Newest first, one copy of each story. */
export function mergeNews(lists: NewsItem[][]): NewsItem[] {
  const seen = new Set<string>();
  return lists
    .flat()
    .sort((a, b) => b.time - a.time)
    .filter((a) => {
      const key = a.title.toLowerCase().replace(/\W+/g, "").slice(0, 70);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function timeAgo(time: number, now = Date.now()): string {
  if (!time) return "";
  const minutes = Math.max(1, Math.round((now - time) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h ago`;
  return `${Math.round(minutes / 1440)} d ago`;
}
