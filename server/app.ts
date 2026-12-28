import "dotenv/config";
import express from "express";

interface AllowedFeed {
  id: string;
  name: string;
  category: string;
  url: string;
}

const ALLOWED_RSS_FEEDS: AllowedFeed[] = [
  {
    id: "bbc-world",
    name: "BBC World",
    category: "World",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml",
  },
  {
    id: "npr-news",
    name: "NPR News",
    category: "World",
    url: "https://feeds.npr.org/1001/rss.xml",
  },
  {
    id: "ars-tech",
    name: "Ars Technica",
    category: "Tech",
    url: "https://feeds.arstechnica.com/arstechnica/technology-lab",
  },
  {
    id: "hn-front",
    name: "Hacker News",
    category: "Tech",
    url: "https://hnrss.org/frontpage",
  },
];

function stripXmlHtml(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = block.match(re);
  return match ? match[1] : "";
}

function parseRssItems(xml: string, feed: AllowedFeed) {
  const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return itemMatches.slice(0, 8).map((itemXml, index) => {
    const title = stripXmlHtml(extractTag(itemXml, "title")) || "Untitled story";
    const desc = stripXmlHtml(extractTag(itemXml, "description"));
    const rawLink = stripXmlHtml(extractTag(itemXml, "link"));
    const pubDate = stripXmlHtml(extractTag(itemXml, "pubDate"));

    let safeUrl = "";
    try {
      const parsed = new URL(rawLink);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        safeUrl = parsed.toString();
      }
    } catch {
      safeUrl = "";
    }

    return {
      id: `${feed.id}-${index}-${title.slice(0, 16).replace(/\W+/g, "")}`,
      title,
      summary: desc.slice(0, 240) || "Read the full report at the original source.",
      source: feed.name,
      feedId: feed.id,
      url: safeUrl,
      publishedAt: pubDate ? pubDate.replace(/\s+\+\d{4}$/, "") : "Recent",
      category: feed.category,
    };
  });
}

function describeWmoCode(code: number): string {
  if (code === 0) return "Clear";
  if (code <= 3) return "Cloudy";
  if (code <= 48) return "Fog";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  if (code <= 99) return "Storm";
  return "Clear";
}

export function createApp() {
  const app = express();

  // The Android app loads from this origin and calls the deployed API.
  app.use("/api", (req, res, next) => {
    if (req.headers.origin === "https://appassets.androidplatform.net") {
      res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
      if (req.method === "OPTIONS") {
        res.sendStatus(204);
        return;
      }
    }
    next();
  });

  app.get("/api/weather", async (req, res) => {
    try {
      const latParam = req.query.lat ? Number(req.query.lat) : null;
      const lonParam = req.query.lon ? Number(req.query.lon) : null;
      const cityQuery = typeof req.query.city === "string" ? req.query.city.trim() : "";

      let lat = latParam;
      let lon = lonParam;
      let locationLabel = "Local";

      if ((lat === null || lon === null || Number.isNaN(lat) || Number.isNaN(lon)) && cityQuery) {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityQuery)}&count=1&language=en&format=json`
        );
        if (!geoRes.ok) {
          res.status(502).json({ error: "Failed to resolve city coordinates." });
          return;
        }
        const geoJson = (await geoRes.json()) as {
          results?: Array<{ latitude: number; longitude: number; name: string }>;
        };
        const first = geoJson.results?.[0];
        if (!first) {
          res.status(404).json({ error: `City "${cityQuery}" not found.` });
          return;
        }
        lat = first.latitude;
        lon = first.longitude;
        locationLabel = first.name;
      }

      if (lat === null || lon === null || Number.isNaN(lat) || Number.isNaN(lon)) {
        res.status(400).json({ error: "Latitude/longitude or city is required." });
        return;
      }

      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day`
      );
      if (!weatherRes.ok) {
        res.status(502).json({ error: "Weather provider returned an error." });
        return;
      }
      const weatherJson = (await weatherRes.json()) as {
        current?: { temperature_2m: number; weather_code: number; is_day: number };
      };
      const current = weatherJson.current;
      if (!current) {
        res.status(502).json({ error: "Weather data unavailable." });
        return;
      }

      res.json({
        tempC: Math.round(current.temperature_2m),
        weatherCode: current.weather_code,
        condition: describeWmoCode(current.weather_code),
        isDay: current.is_day === 1,
        locationLabel,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Weather lookup failed.";
      res.status(500).json({ error: msg });
    }
  });

  app.get("/api/news", async (req, res) => {
    const requestedFeed = typeof req.query.feed === "string" ? req.query.feed.trim() : "all";
    const feeds =
      requestedFeed && requestedFeed !== "all"
        ? ALLOWED_RSS_FEEDS.filter((f) => f.id === requestedFeed)
        : ALLOWED_RSS_FEEDS;

    if (feeds.length === 0) {
      res.status(400).json({ error: "Unsupported news feed selection." });
      return;
    }

    try {
      const results = await Promise.allSettled(
        feeds.map(async (feed) => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 5000);
          try {
            const resp = await fetch(feed.url, {
              signal: controller.signal,
              headers: { "User-Agent": "SkyDive-Reader/1.0" },
            });
            if (!resp.ok) {
              throw new Error(`${feed.name} returned HTTP ${resp.status}`);
            }
            const xml = await resp.text();
            return parseRssItems(xml, feed);
          } finally {
            clearTimeout(timer);
          }
        })
      );

      const articles = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      if (articles.length === 0) {
        res.status(502).json({
          error: "Unable to reach live RSS news feeds in this environment.",
          articles: [],
          sources: ALLOWED_RSS_FEEDS.map((f) => ({ id: f.id, name: f.name, category: f.category })),
        });
        return;
      }

      res.json({
        articles,
        sources: ALLOWED_RSS_FEEDS.map((f) => ({ id: f.id, name: f.name, category: f.category })),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load news feeds.";
      res.status(500).json({ error: msg, articles: [] });
    }
  });

  return app;
}
