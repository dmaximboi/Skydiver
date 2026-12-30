import "dotenv/config";
import express from "express";
import { mergeNews, NEWS_FEEDS, parseFeed } from "../src/services/newsCore.js";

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
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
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

  // AI content reports from users. Set REPORT_WEBHOOK_URL to receive them; they are also logged.
  let windowStart = 0;
  let received = 0;
  app.post("/api/report", express.json({ limit: "20kb" }), async (req, res) => {
    if (Date.now() - windowStart > 600_000) [windowStart, received] = [Date.now(), 0];
    if (++received > 30) {
      res.status(429).json({ error: "Too many reports right now. Try again later." });
      return;
    }
    const clip = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
    const report = {
      reason: clip(req.body?.reason, 200),
      content: clip(req.body?.content, 4000),
      model: clip(req.body?.model, 100),
      at: new Date().toISOString(),
    };
    if (!report.reason) {
      res.status(400).json({ error: "A reason is required." });
      return;
    }
    console.log("AI content report", JSON.stringify(report));
    const hook = process.env.REPORT_WEBHOOK_URL;
    if (hook) {
      const text = `SkyDive AI report: ${report.reason}\n${report.model}\n${report.content}`;
      const sent = await fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...report, text, content: text.slice(0, 1900) }),
        signal: AbortSignal.timeout(6000),
      }).then((r) => r.ok, () => false);
      if (!sent) {
        res.status(502).json({ error: "The report could not be delivered. Try again." });
        return;
      }
    }
    res.json({ ok: true });
  });

  app.get("/api/news", async (_req, res) => {
    const results = await Promise.allSettled(
      NEWS_FEEDS.map(async (feed) => {
        const resp = await fetch(feed.url, {
          signal: AbortSignal.timeout(6000),
          headers: { "User-Agent": "SkyDive-Reader/1.0" },
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return parseFeed(await resp.text(), feed);
      })
    );
    const articles = mergeNews(results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])));
    if (!articles.length) {
      res.status(502).json({ error: "Unable to reach the news feeds.", articles: [] });
      return;
    }
    res.json({ articles });
  });

  return app;
}
