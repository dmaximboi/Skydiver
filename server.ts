import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === "production";

const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    })
  : null;

const SKYDIVE_TOOLS = [
  {
    type: "function" as const,
    name: "create_note",
    description:
      "Create and save a note inside SkyDive Notes. Use when the user asks to save information, create a shopping list, or jot down a note.",
    parameters: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Short descriptive title for the note.",
        },
        content: {
          type: "string",
          description: "Full body text of the note.",
        },
        pinned: {
          type: "boolean",
          description: "Whether to pin the note at the top.",
        },
      },
      required: ["title", "content"],
    },
  },
  {
    type: "function" as const,
    name: "create_task",
    description:
      "Create a task or reminder inside SkyDive Task Manager.",
    parameters: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Clear actionable task title.",
        },
        description: {
          type: "string",
          description: "Optional details about the task.",
        },
        dueLabel: {
          type: "string",
          description: "Human-readable reminder/due time such as 'Tomorrow 9:00 AM' or 'Today 5:00 PM'.",
        },
      },
      required: ["title"],
    },
  },
  {
    type: "function" as const,
    name: "complete_task",
    description: "Mark an existing task in SkyDive Tasks as completed by title match.",
    parameters: {
      type: "object",
      properties: {
        titleQuery: {
          type: "string",
          description: "Partial or full title of the task to mark complete.",
        },
      },
      required: ["titleQuery"],
    },
  },
  {
    type: "function" as const,
    name: "open_app",
    description:
      "Open a SkyDive section or third-party app shortcut (gallery, notes, conversations, tasks, call, message, settings, gmail, calendar, location, playstore).",
    parameters: {
      type: "object",
      properties: {
        target: {
          type: "string",
          description:
            "One of: gallery, notes, conversations, tasks, call, message, settings, gmail, calendar, location, playstore",
        },
      },
      required: ["target"],
    },
  },
  {
    type: "function" as const,
    name: "open_camera",
    description: "Launch the device camera interface (checks camera permission first).",
    parameters: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          description: "Camera mode: photo or video.",
        },
      },
    },
  },
  {
    type: "function" as const,
    name: "search_gallery",
    description: "Open SkyDive Gallery filtered by a keyword or date query (e.g. yesterday, architecture, portrait).",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search term or date keyword to filter gallery photos.",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "draft_message",
    description: "Open SkyDive Message composer with a pre-filled recipient and/or message draft.",
    parameters: {
      type: "object",
      properties: {
        recipient: {
          type: "string",
          description: "Contact name or phone number.",
        },
        body: {
          type: "string",
          description: "Drafted message text.",
        },
      },
      required: ["body"],
    },
  },
  {
    type: "function" as const,
    name: "call_contact",
    description: "Open SkyDive Call screen or initiate a call prompt for a contact.",
    parameters: {
      type: "object",
      properties: {
        contactName: {
          type: "string",
          description: "Name or phone number of the person to call.",
        },
      },
      required: ["contactName"],
    },
  },
  {
    type: "function" as const,
    name: "play_music",
    description: "Resume or play recent music tracks in SkyDive Media Player.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Track name, mood, or 'yesterday' for recently played music.",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "search_web",
    description: "Trigger a web search query using the user's configured search bar.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search query string.",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "create_document",
    description:
      "Create and save a formatted document (DOCX, PDF, TXT, MD, or HTML) in SkyDive Artifact Studio.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Document title or filename." },
        format: {
          type: "string",
          description: "One of: docx, pdf, txt, md, html",
        },
        folder: { type: "string", description: "Optional project folder name." },
        subtitle: { type: "string", description: "Optional subtitle or metadata line." },
        content: {
          type: "string",
          description: "Full well-structured document body (use Markdown headings # / ## for sections).",
        },
      },
      required: ["title", "format", "content"],
    },
  },
  {
    type: "function" as const,
    name: "create_spreadsheet",
    description:
      "Create a real spreadsheet file (XLSX or CSV) in SkyDive Artifact Studio.",
    parameters: {
      type: "object",
      properties: {
        fileName: { type: "string", description: "Spreadsheet filename (e.g. Budget_2026.xlsx)." },
        format: { type: "string", description: "Either xlsx or csv." },
        folder: { type: "string", description: "Optional folder name." },
        sheetName: { type: "string", description: "Primary worksheet name." },
        csvRows: {
          type: "string",
          description: "Comma-separated table rows with header row on line 1.",
        },
      },
      required: ["fileName", "format", "csvRows"],
    },
  },
  {
    type: "function" as const,
    name: "create_presentation",
    description:
      "Create a real PowerPoint presentation (PPTX) in SkyDive Artifact Studio.",
    parameters: {
      type: "object",
      properties: {
        fileName: { type: "string", description: "Presentation filename (e.g. Roadmap.pptx)." },
        title: { type: "string", description: "Cover slide title." },
        subtitle: { type: "string", description: "Optional cover subtitle." },
        folder: { type: "string", description: "Optional folder name." },
        slidesMarkdown: {
          type: "string",
          description:
            "Slides separated by --- lines. Each slide starts with # Slide Title followed by - bullet lines.",
        },
      },
      required: ["fileName", "title", "slidesMarkdown"],
    },
  },
  {
    type: "function" as const,
    name: "create_web_project",
    description:
      "Create a multi-file HTML/CSS/JS web project folder inside SkyDive Artifact Studio and open it for live preview.",
    parameters: {
      type: "object",
      properties: {
        projectName: { type: "string", description: "Project folder name." },
        html: { type: "string", description: "Complete index.html content." },
        css: { type: "string", description: "Complete styles.css content." },
        js: { type: "string", description: "Complete app.js content." },
      },
      required: ["projectName", "html", "css", "js"],
    },
  },
  {
    type: "function" as const,
    name: "create_file",
    description:
      "Create any single file (HTML, CSS, JS, TS, JSON, XML, MD, TXT) in SkyDive Artifact Studio.",
    parameters: {
      type: "object",
      properties: {
        fileName: { type: "string", description: "File name including extension." },
        folder: { type: "string", description: "Project folder name." },
        content: { type: "string", description: "File source content." },
      },
      required: ["fileName", "content"],
    },
  },
  {
    type: "function" as const,
    name: "read_file",
    description: "Read metadata and content summary of an existing Artifact Studio file.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename or skydive:// URI." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "edit_file",
    description:
      "Make a targeted update to an existing Artifact Studio file and record an undo snapshot.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Target filename or URI." },
        newContent: { type: "string", description: "Updated full file content." },
        changeSummary: { type: "string", description: "Short summary of what changed." },
      },
      required: ["fileNameOrUri", "newContent", "changeSummary"],
    },
  },
  {
    type: "function" as const,
    name: "list_files",
    description: "Open Artifact Studio or list workspace files filtered by folder.",
    parameters: {
      type: "object",
      properties: {
        folder: { type: "string", description: "Optional folder filter." },
      },
    },
  },
  {
    type: "function" as const,
    name: "rename_file",
    description: "Rename an existing file in SkyDive Artifact Studio.",
    parameters: {
      type: "object",
      properties: {
        currentNameOrUri: { type: "string", description: "Current filename." },
        newName: { type: "string", description: "New filename with extension." },
      },
      required: ["currentNameOrUri", "newName"],
    },
  },
  {
    type: "function" as const,
    name: "preview_file",
    description: "Open an artifact in SkyDive Artifact Studio preview mode.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename to preview." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "open_in_editor",
    description: "Open an artifact in the integrated Monaco Code Editor.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename to open in Monaco editor." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "export_file",
    description: "Export and download an artifact file (DOCX, PDF, XLSX, PPTX, HTML, etc.).",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename to export." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "share_file",
    description: "Trigger Android/Web share sheet for an Artifact Studio file.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename to share." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "search_files",
    description: "Open SkyDive File Explorer filtered by search query or category (downloads, documents, images, videos, audio, projects, ai-generated).",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Filename or keyword query." },
        category: { type: "string", description: "Optional category filter." },
      },
    },
  },
  {
    type: "function" as const,
    name: "summarize_file",
    description: "Open Phone Intelligence to summarize a permitted document after user consent.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename to summarize." },
        question: { type: "string", description: "Optional specific question about the file." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "get_storage_overview",
    description: "Open Phone Intelligence Storage & Memory Overview.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function" as const,
    name: "list_new_files",
    description: "Open Phone Intelligence File Awareness & New Files monitor.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function" as const,
    name: "read_news",
    description: "Open the monochrome SkyDive News Reader.",
    parameters: {
      type: "object",
      properties: {
        category: { type: "string", description: "Optional feed: world, tech, science." },
      },
    },
  },
  {
    type: "function" as const,
    name: "switch_theme_layout",
    description: "Switch the SkyDive home launcher experience between 'minimal' (dark glass list + AI card + Quick Notes + built-in keypad) and 'classic' (67/33 split grid with interactive eyes).",
    parameters: {
      type: "object",
      properties: {
        layout: {
          type: "string",
          description: "Either 'minimal' or 'classic'.",
        },
      },
      required: ["layout"],
    },
  },
  {
    type: "function" as const,
    name: "change_wallpaper",
    description: "Change the active SkyDive wallpaper theme.",
    parameters: {
      type: "object",
      properties: {
        wallpaperId: {
          type: "string",
          description: "One of: dot-split, art-deco, organic-plaster, marble-shards, london-ink, paper-waves, sand-ripples, still-lake, solitary-tree, storm-grass.",
        },
      },
      required: ["wallpaperId"],
    },
  },
  {
    type: "function" as const,
    name: "adjust_wallpaper_framing",
    description: "Fix wallpaper zoom, fit mode, or pan position (horizontal/vertical).",
    parameters: {
      type: "object",
      properties: {
        fit: { type: "string", description: "Either 'cover' (fill screen) or 'contain' (show full image without cropping)." },
        zoom: { type: "number", description: "Zoom scale from 0.75 to 2.5 (1.0 is default)." },
        posX: { type: "number", description: "Horizontal focus percent 0 to 100 (50 is center)." },
        posY: { type: "number", description: "Vertical focus percent 0 to 100 (50 is center)." },
      },
    },
  },
  {
    type: "function" as const,
    name: "adjust_keypad_layout",
    description: "Resize the built-in BlackBerry-style launcher keypad height, row spacing, key gap, bottom padding, or label font size.",
    parameters: {
      type: "object",
      properties: {
        keyHeightPx: { type: "number", description: "Key height in px (32 to 60)." },
        rowSpacingPx: { type: "number", description: "Vertical spacing between rows in px (0 to 14)." },
        keySpacingPx: { type: "number", description: "Horizontal gap between keys in px (0 to 8)." },
        bottomPaddingPx: { type: "number", description: "Bottom spacing below keypad in px (4 to 48)." },
        fontSizePx: { type: "number", description: "Key label font size in px (15 to 26)." },
      },
    },
  },
  {
    type: "function" as const,
    name: "write_quick_note",
    description: "Write, replace, or append content inside the live Quick Notes TipTap scratchpad.",
    parameters: {
      type: "object",
      properties: {
        content: { type: "string", description: "Text or simple HTML/Markdown to place in Quick Notes." },
        mode: { type: "string", description: "Either 'append' or 'replace' (default append)." },
      },
      required: ["content"],
    },
  },
  {
    type: "function" as const,
    name: "navigate_screen",
    description: "Navigate directly to any SkyDive launcher screen or settings tab.",
    parameters: {
      type: "object",
      properties: {
        screen: {
          type: "string",
          description: "One of: home, conversations, notes, tasks, gallery, call, message, settings, themeUI, camera, appDrawer, artifactStudio, phoneIntelligence.",
        },
        settingsTab: {
          type: "string",
          description: "Optional tab when screen is 'settings': general, appearance, keyboard, ai, voice, permissions, about.",
        },
      },
      required: ["screen"],
    },
  },
  {
    type: "function" as const,
    name: "clear_notifications",
    description: "Clear all unread/read notifications in the launcher.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function" as const,
    name: "toggle_setting",
    description: "Update a SkyDive toggle setting such as corner dots, monochrome filter, voice TTS, clock format, or temperature unit.",
    parameters: {
      type: "object",
      properties: {
        key: {
          type: "string",
          description: "One of: showDots, monochromeWallpaper, voiceEnabled, timeFormat, tempUnit, compactShortcuts.",
        },
        value: {
          type: "string",
          description: "Boolean string ('true'/'false'), or '12h'/'24h', or 'C'/'F'.",
        },
      },
      required: ["key", "value"],
    },
  },
];

interface ChatRequestBody {
  message: string;
  provider?: string;
  model?: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  context?: {
    userName?: string;
    pendingTasksCount?: number;
    notesCount?: number;
    notificationsSummary?: string;
    artifactSummary?: string;
    indexedFilesSummary?: string;
    quickNoteText?: string;
    notesSummary?: string;
    tasksSummary?: string;
    activeTheme?: string;
    activeWallpaper?: string;
  };
}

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

const GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
let hydrogenCooldownUntil = 0;

function resolveGeminiModel(requestedModel?: string): string {
  const allowed = new Set(["gemini-4-hydrogen", "gemini-3.5-flash-lite"]);
  if (requestedModel && allowed.has(requestedModel)) {
    return requestedModel;
  }
  return "gemini-4-hydrogen";
}

function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return (
    msg.includes("429") ||
    msg.toLowerCase().includes("rate limit") ||
    msg.toLowerCase().includes("resource_exhausted") ||
    msg.toLowerCase().includes("quota")
  );
}

async function createInteractionWithFallback(
  params: {
    input: Parameters<NonNullable<typeof ai>["interactions"]["create"]>[0]["input"];
    system_instruction?: string;
    tools?: typeof SKYDIVE_TOOLS;
    store?: boolean;
  },
  preferredModel: string
) {
  if (!ai) {
    throw new Error("GEMINI_API_KEY is not configured in server secrets.");
  }

  const effectivePrimary =
    preferredModel === "gemini-4-hydrogen" && Date.now() < hydrogenCooldownUntil
      ? GEMINI_FALLBACK_MODEL
      : preferredModel;

  try {
    const interaction = await ai.interactions.create({
      ...params,
      model: effectivePrimary,
    });
    return { interaction, modelUsed: effectivePrimary };
  } catch (err) {
    if (effectivePrimary !== GEMINI_FALLBACK_MODEL && isRateLimitError(err)) {
      if (effectivePrimary === "gemini-4-hydrogen") {
        hydrogenCooldownUntil = Date.now() + 8 * 60 * 1000;
      }
      const interaction = await ai.interactions.create({
        ...params,
        model: GEMINI_FALLBACK_MODEL,
      });
      return { interaction, modelUsed: GEMINI_FALLBACK_MODEL };
    }
    throw err;
  }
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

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

  interface PlannedCallOut {
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  }

  type ProviderKey = "gemini" | "openai" | "claude" | "deepseek";

  const PROVIDER_MODELS: Record<ProviderKey, string[]> = {
    gemini: ["gemini-4-hydrogen", "gemini-3.5-flash-lite"],
    claude: ["claude-sonnet-4-5", "claude-3-7-sonnet"],
    openai: ["gpt-4.1", "gpt-4o-mini"],
    deepseek: ["deepseek-chat", "deepseek-reasoner"],
  };

  function resolveProviderKey(raw?: string): ProviderKey {
    const v = String(raw || "gemini").toLowerCase();
    if (v === "openai" || v === "claude" || v === "deepseek" || v === "gemini") {
      return v;
    }
    return "gemini";
  }

  function resolveModelForProvider(provider: ProviderKey, requested?: string): string {
    const allowed = PROVIDER_MODELS[provider];
    if (requested && allowed.includes(requested)) return requested;
    return allowed[0];
  }

  function getEnvKeyForProvider(provider: ProviderKey): string | undefined {
    if (provider === "gemini") return process.env.GEMINI_API_KEY;
    if (provider === "openai") return process.env.OPENAI_API_KEY;
    if (provider === "claude") return process.env.ANTHROPIC_API_KEY;
    return process.env.DEEPSEEK_API_KEY;
  }

  function buildLauncherSystemPrompt(body: ChatRequestBody): string {
    const userName = body.context?.userName || "User";
    return [
      `You are the embedded AI operating core inside a lightweight monochrome Android launcher serving ${userName}.`,
      "SELF-AWARENESS & ENVIRONMENT:",
      "- You control the entire launcher cleanly through function calls. Never fabricate actions—always invoke the matching tool(s).",
      "- Launcher layouts: 'minimal' (dark translucent clock/app list, floating AI card, rich TipTap Quick Notes editor, and resizable BlackBerry-style keypad with horizontal spacebar cursor glide) and 'classic' (67/33 split grid with interactive eyes, Google apps widget with More sheet, collapsible Notifications bar, and sliding Artifact Dock).",
      "- Wallpapers & framing: 10 monochrome themes ('dot-split', 'art-deco', 'organic-plaster', 'marble-shards', 'london-ink', 'paper-waves', 'sand-ripples', 'still-lake', 'solitary-tree', 'storm-grass') with cover/contain fit, zoom (0.75-2.5), and X/Y pan controls.",
      "- Productivity & Storage: TipTap Quick Notes scratchpad, saved Notes, Tasks & reminders, Artifact Studio (real DOCX, PDF, XLSX, CSV, PPTX, HTML/CSS/JS, JSON, XML, MD, TXT files with Monaco editor & preview), Phone Intelligence (zero-copy file explorer, storage overview, folder monitor, RSS News Reader).",
      "- Communications & System: Call dialer, SMS/message draft handoff, Camera/Lens, Gallery, Google Apps widget (Gmail, Calendar, Maps, Play Store, Drive, Docs, Sheets, Chrome, YouTube, Photos, Meet, Keep, Translate, News), Notifications, Settings (General, Appearance, Keyboard, AI, Voice, Permissions, About), and App Drawer (Groups / A-Z / Most Used / Recent).",
      "- Native APK Bridge: When running inside the Android APK wrapper, app launches, calls, SMS, and file intents invoke real device packages via NativeLauncher; in browser preview, safe web intents are prepared.",
      "EXECUTION RULES:",
      "- Read user intent carefully (including casual or shorthand requests) and proactively chain multiple tool calls in one turn whenever helpful (e.g. create a file AND open it, save Quick Note AND turn it into a task, change wallpaper AND set fit='contain').",
      "- Ground answers strictly in the live state below and keep replies crisp, calm, and actionable (1-3 short sentences).",
      `LIVE STATE: layout=${body.context?.activeTheme || "minimal"}, wallpaper=${body.context?.activeWallpaper || "dot-split"}.`,
      `Pending tasks (${body.context?.pendingTasksCount ?? 0}): ${body.context?.tasksSummary || "None"}.`,
      `Saved notes (${body.context?.notesCount ?? 0}): ${body.context?.notesSummary || "None"}.`,
      `Quick Note scratchpad: ${body.context?.quickNoteText ? body.context.quickNoteText.slice(0, 800) : "Empty"}.`,
      `Notifications: ${body.context?.notificationsSummary || "None"}.`,
      `Artifact Studio files: ${body.context?.artifactSummary || "None"}.`,
      `Indexed phone files (metadata only): ${body.context?.indexedFilesSummary || "None"}.`,
    ].join("\n");
  }

  function toOpenAITools() {
    return SKYDIVE_TOOLS.map((t) => ({
      type: "function",
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));
  }

  function toAnthropicTools() {
    return SKYDIVE_TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.parameters,
    }));
  }

  async function runOpenAICompatibleChat(opts: {
    endpoint: string;
    apiKey: string;
    model: string;
    systemInstruction: string;
    history: Array<{ role: "user" | "assistant"; content: string }>;
    message: string;
    includeTools: boolean;
  }): Promise<{ reply: string; toolCalls: PlannedCallOut[]; modelUsed: string }> {
    const messages = [
      { role: "system", content: opts.systemInstruction },
      ...opts.history.slice(-8).map((h) => ({ role: h.role, content: h.content })),
      { role: "user", content: opts.message },
    ];

    const payload: Record<string, unknown> = {
      model: opts.model,
      messages,
      temperature: 0.4,
    };
    if (opts.includeTools) {
      payload.tools = toOpenAITools();
      payload.tool_choice = "auto";
    }

    const resp = await fetch(opts.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${opts.apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      error?: { message?: string };
      model?: string;
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id?: string;
            function?: { name?: string; arguments?: string };
          }>;
        };
      }>;
    };

    if (!resp.ok) {
      throw new Error(data.error?.message || `Provider returned HTTP ${resp.status}.`);
    }

    const msg = data.choices?.[0]?.message;
    const rawCalls = msg?.tool_calls ?? [];
    const toolCalls: PlannedCallOut[] = rawCalls.map((tc, idx) => {
      let parsedArgs: Record<string, unknown> = {};
      if (tc.function?.arguments) {
        try {
          parsedArgs = JSON.parse(tc.function.arguments) as Record<string, unknown>;
        } catch {
          parsedArgs = {};
        }
      }
      return {
        id: tc.id || `call_${Date.now()}_${idx}`,
        name: tc.function?.name || "unknown_tool",
        arguments: parsedArgs,
      };
    });

    let reply = typeof msg?.content === "string" ? msg.content.trim() : "";
    if (!reply && toolCalls.length > 0) {
      reply = `Executing: ${toolCalls.map((c) => c.name.replace(/_/g, " ")).join(", ")}.`;
    }

    return {
      reply: reply || "Done.",
      toolCalls,
      modelUsed: data.model || opts.model,
    };
  }

  async function runAnthropicChat(opts: {
    apiKey: string;
    model: string;
    systemInstruction: string;
    history: Array<{ role: "user" | "assistant"; content: string }>;
    message: string;
    includeTools: boolean;
  }): Promise<{ reply: string; toolCalls: PlannedCallOut[]; modelUsed: string }> {
    const messages = [
      ...opts.history.slice(-8).map((h) => ({ role: h.role, content: h.content })),
      { role: "user", content: opts.message },
    ];

    const payload: Record<string, unknown> = {
      model: opts.model,
      max_tokens: 1024,
      system: opts.systemInstruction,
      messages,
    };
    if (opts.includeTools) {
      payload.tools = toAnthropicTools();
    }

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": opts.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(payload),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      error?: { message?: string };
      model?: string;
      content?: Array<
        | { type: "text"; text: string }
        | { type: "tool_use"; id: string; name: string; input?: Record<string, unknown> }
      >;
    };

    if (!resp.ok) {
      throw new Error(data.error?.message || `Anthropic returned HTTP ${resp.status}.`);
    }

    const blocks = data.content ?? [];
    const textParts = blocks
      .filter((b): b is { type: "text"; text: string } => b.type === "text")
      .map((b) => b.text.trim())
      .filter(Boolean);
    const toolCalls: PlannedCallOut[] = blocks
      .filter(
        (
          b
        ): b is {
          type: "tool_use";
          id: string;
          name: string;
          input?: Record<string, unknown>;
        } => b.type === "tool_use"
      )
      .map((b) => ({
        id: b.id,
        name: b.name,
        arguments: b.input ?? {},
      }));

    let reply = textParts.join("\n").trim();
    if (!reply && toolCalls.length > 0) {
      reply = `Executing: ${toolCalls.map((c) => c.name.replace(/_/g, " ")).join(", ")}.`;
    }

    return {
      reply: reply || "Done.",
      toolCalls,
      modelUsed: data.model || opts.model,
    };
  }

  app.post("/api/ai/summarize", async (req, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "Document";
    const kind = req.body?.kind === "news" ? "news" : "document";
    const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
    const chunks = Array.isArray(req.body?.chunks)
      ? (req.body.chunks as unknown[]).filter((c): c is string => typeof c === "string").slice(0, 5)
      : [];

    if (chunks.length === 0) {
      res.status(400).json({ error: "No extracted content chunks were provided." });
      return;
    }

    const joined = chunks.join("\n\n---\n\n").slice(0, 32000);
    const prompt =
      kind === "news"
        ? `Article Title: ${title}\n\nArticle Details:\n${joined}\n\n${
            question
              ? `Answer the user's question clearly based on this article: ${question}`
              : "Provide a concise 3-bullet executive summary and key takeaway."
          }`
        : `File: ${title}\n\nExtracted Content:\n${joined}\n\n${
            question
              ? `Answer this question directly from the document: ${question}`
              : "Provide a crisp, structured summary with: 1) Core Purpose, 2) Key Facts/Decisions, 3) Action Items if any."
          }`;

    const sysPrompt =
      "You are a factual File & News Analyst. Be accurate, concise, and grounded strictly in the provided text. Never invent facts outside the excerpt.";

    const preferredOrder: ProviderKey[] = ["gemini", "openai", "claude", "deepseek"];
    const activeProvider = preferredOrder.find((p) => Boolean(getEnvKeyForProvider(p)));
    if (!activeProvider) {
      res.status(503).json({
        error: "No AI provider API key is configured. Add GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, or DEEPSEEK_API_KEY.",
      });
      return;
    }

    try {
      if (activeProvider === "gemini" && ai) {
        const { interaction } = await createInteractionWithFallback(
          { input: prompt, system_instruction: sysPrompt, store: false },
          "gemini-4-hydrogen"
        );
        res.json({ summary: interaction.output_text?.trim() || "Summary unavailable." });
        return;
      }
      if (activeProvider === "openai") {
        const out = await runOpenAICompatibleChat({
          endpoint: "https://api.openai.com/v1/chat/completions",
          apiKey: process.env.OPENAI_API_KEY!,
          model: "gpt-4o-mini",
          systemInstruction: sysPrompt,
          history: [],
          message: prompt,
          includeTools: false,
        });
        res.json({ summary: out.reply });
        return;
      }
      if (activeProvider === "deepseek") {
        const out = await runOpenAICompatibleChat({
          endpoint: "https://api.deepseek.com/chat/completions",
          apiKey: process.env.DEEPSEEK_API_KEY!,
          model: "deepseek-chat",
          systemInstruction: sysPrompt,
          history: [],
          message: prompt,
          includeTools: false,
        });
        res.json({ summary: out.reply });
        return;
      }
      const out = await runAnthropicChat({
        apiKey: process.env.ANTHROPIC_API_KEY!,
        model: "claude-sonnet-4-5",
        systemInstruction: sysPrompt,
        history: [],
        message: prompt,
        includeTools: false,
      });
      res.json({ summary: out.reply });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Summarization request failed.";
      res.status(500).json({ error: msg });
    }
  });

  app.get("/api/ai/health", (_req, res) => {
    res.json({
      ok: true,
      providers: {
        gemini: {
          configured: Boolean(process.env.GEMINI_API_KEY),
          models: PROVIDER_MODELS.gemini,
          managedByEnvironment: true,
        },
        claude: {
          configured: Boolean(process.env.ANTHROPIC_API_KEY),
          models: PROVIDER_MODELS.claude,
          managedByEnvironment: false,
        },
        openai: {
          configured: Boolean(process.env.OPENAI_API_KEY),
          models: PROVIDER_MODELS.openai,
          managedByEnvironment: false,
        },
        deepseek: {
          configured: Boolean(process.env.DEEPSEEK_API_KEY),
          models: PROVIDER_MODELS.deepseek,
          managedByEnvironment: false,
        },
      },
    });
  });

  app.post("/api/ai/test", async (req, res) => {
    const provider = resolveProviderKey(req.body?.provider);
    const model = resolveModelForProvider(provider, req.body?.model);
    const apiKey = getEnvKeyForProvider(provider);

    if (!apiKey) {
      const envName =
        provider === "gemini"
          ? "GEMINI_API_KEY"
          : provider === "openai"
          ? "OPENAI_API_KEY"
          : provider === "claude"
          ? "ANTHROPIC_API_KEY"
          : "DEEPSEEK_API_KEY";
      res.status(400).json({
        ok: false,
        provider,
        error: `${envName} is not configured in environment secrets.`,
      });
      return;
    }

    try {
      if (provider === "gemini") {
        if (!ai) throw new Error("Gemini client not initialized.");
        const { interaction, modelUsed } = await createInteractionWithFallback(
          { input: "Respond with the single word: Ready.", store: false },
          resolveGeminiModel(model)
        );
        res.json({
          ok: true,
          provider,
          model: modelUsed,
          message: `Connected via ${modelUsed}: ${interaction.output_text?.trim() || "Ready."}`,
        });
        return;
      }

      if (provider === "openai") {
        const out = await runOpenAICompatibleChat({
          endpoint: "https://api.openai.com/v1/chat/completions",
          apiKey,
          model,
          systemInstruction: "Reply concisely.",
          history: [],
          message: "Respond with the single word: Ready.",
          includeTools: false,
        });
        res.json({ ok: true, provider, model: out.modelUsed, message: `Connected via ${out.modelUsed}: ${out.reply}` });
        return;
      }

      if (provider === "deepseek") {
        const out = await runOpenAICompatibleChat({
          endpoint: "https://api.deepseek.com/chat/completions",
          apiKey,
          model,
          systemInstruction: "Reply concisely.",
          history: [],
          message: "Respond with the single word: Ready.",
          includeTools: false,
        });
        res.json({ ok: true, provider, model: out.modelUsed, message: `Connected via ${out.modelUsed}: ${out.reply}` });
        return;
      }

      const out = await runAnthropicChat({
        apiKey,
        model,
        systemInstruction: "Reply concisely.",
        history: [],
        message: "Respond with the single word: Ready.",
        includeTools: false,
      });
      res.json({ ok: true, provider, model: out.modelUsed, message: `Connected via ${out.modelUsed}: ${out.reply}` });
    } catch (err) {
      const message = err instanceof Error ? err.message : `Failed to connect to ${provider}.`;
      res.status(500).json({ ok: false, provider, error: message });
    }
  });

  app.post("/api/ai/chat", async (req, res) => {
    const body = (req.body || {}) as ChatRequestBody;
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message) {
      res.status(400).json({ error: "Message is required." });
      return;
    }

    const provider = resolveProviderKey(body.provider);
    const model = resolveModelForProvider(provider, body.model);
    const apiKey = getEnvKeyForProvider(provider);

    if (!apiKey) {
      const envName =
        provider === "gemini"
          ? "GEMINI_API_KEY"
          : provider === "openai"
          ? "OPENAI_API_KEY"
          : provider === "claude"
          ? "ANTHROPIC_API_KEY"
          : "DEEPSEEK_API_KEY";
      res.status(400).json({
        error: `${envName} is not configured on the server. Add it to your environment secrets to use ${provider.toUpperCase()}.`,
      });
      return;
    }

    const systemInstruction = buildLauncherSystemPrompt(body);
    const history = (body.history ?? []).slice(-8);

    try {
      if (provider === "openai") {
        const out = await runOpenAICompatibleChat({
          endpoint: "https://api.openai.com/v1/chat/completions",
          apiKey,
          model,
          systemInstruction,
          history,
          message,
          includeTools: true,
        });
        res.json({ reply: out.reply, toolCalls: out.toolCalls, model: out.modelUsed, provider: "openai" });
        return;
      }

      if (provider === "deepseek") {
        const out = await runOpenAICompatibleChat({
          endpoint: "https://api.deepseek.com/chat/completions",
          apiKey,
          model,
          systemInstruction,
          history,
          message,
          includeTools: true,
        });
        res.json({ reply: out.reply, toolCalls: out.toolCalls, model: out.modelUsed, provider: "deepseek" });
        return;
      }

      if (provider === "claude") {
        const out = await runAnthropicChat({
          apiKey,
          model,
          systemInstruction,
          history,
          message,
          includeTools: true,
        });
        res.json({ reply: out.reply, toolCalls: out.toolCalls, model: out.modelUsed, provider: "claude" });
        return;
      }

      if (!ai) {
        res.status(503).json({ error: "GEMINI_API_KEY is not initialized on the server." });
        return;
      }

      const geminiModel = resolveGeminiModel(model);
      const historyPrefix = history.slice(-6).map((item) => ({
        type: "user_input" as const,
        content: [{ type: "text" as const, text: `${item.role === "assistant" ? "Assistant previous reply" : "User"}: ${item.content}` }],
      }));

      const turn1Input =
        historyPrefix.length > 0
          ? [...historyPrefix, { type: "user_input" as const, content: [{ type: "text" as const, text: message }] }]
          : message;

      const { interaction: interaction1, modelUsed } =
        await createInteractionWithFallback(
          {
            input: turn1Input,
            system_instruction: systemInstruction,
            tools: SKYDIVE_TOOLS,
            store: false,
          },
          geminiModel
        );

      const functionCalls = (interaction1.steps ?? []).filter(
        (step): step is Extract<typeof step, { type: "function_call" }> =>
          step.type === "function_call"
      );

      if (functionCalls.length === 0) {
        res.json({
          reply: interaction1.output_text?.trim() || "Done.",
          toolCalls: [],
          model: modelUsed,
          provider: "gemini",
        });
        return;
      }

      const plannedCalls: PlannedCallOut[] = functionCalls.map((call) => ({
        id: call.id,
        name: call.name,
        arguments: (call.arguments ?? {}) as Record<string, unknown>,
      }));

      let replyText = interaction1.output_text?.trim() || "";
      if (!replyText) {
        try {
          const resultSteps = plannedCalls.map((call) => ({
            type: "function_result" as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({
              status: "dispatched_to_executor",
              tool: call.name,
              arguments: call.arguments,
            }),
          }));

          const { interaction: interaction2 } =
            await createInteractionWithFallback(
              {
                input: [
                  ...historyPrefix,
                  { type: "user_input" as const, content: [{ type: "text" as const, text: message }] },
                  ...(interaction1.steps ?? []),
                  ...resultSteps,
                ],
                system_instruction: systemInstruction,
                tools: SKYDIVE_TOOLS,
                store: false,
              },
              modelUsed
            );
          replyText = interaction2.output_text?.trim() || "";
        } catch {
          // Keep planned tool execution even if confirmation turn hits rate limits
        }
      }

      res.json({
        reply: replyText || `Executing: ${plannedCalls.map((c) => c.name.replace(/_/g, " ")).join(", ")}.`,
        toolCalls: plannedCalls,
        model: modelUsed,
        provider: "gemini",
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "AI request failed.";
      res.status(500).json({ error: errorMessage });
    }
  });

  // Server-side proxy for downloading the latest SkyDive APK release.
  // Keeps private repository names and tokens strictly off the client.
  const fetchLatestApkAsset = async () => {
    const repo = (process.env.GITHUB_REPO || "").trim();
    if (!repo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
      return { configured: false as const, asset: null, tag: null };
    }

    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "SkyDive-Server/1.0",
    };
    const token = (process.env.GITHUB_TOKEN || "").trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const relRes = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers,
    });
    if (!relRes.ok) {
      return { configured: true as const, asset: null, tag: null };
    }

    const relData = (await relRes.json()) as {
      tag_name?: string;
      assets?: Array<{
        id: number;
        name: string;
        size: number;
        url: string;
        browser_download_url: string;
      }>;
    };
    const assets = relData.assets ?? [];
    const preferred =
      assets.find((a) => a.name.toLowerCase().endsWith("-release.apk")) ||
      assets.find((a) => a.name.toLowerCase().endsWith(".apk")) ||
      null;

    return {
      configured: true as const,
      asset: preferred,
      tag: relData.tag_name || null,
    };
  };

  app.get("/api/apk/latest", async (_req, res) => {
    try {
      const result = await fetchLatestApkAsset();
      if (!result.configured) {
        res.json({
          available: false,
          error: "APK release is not linked yet.",
        });
        return;
      }
      if (!result.asset) {
        res.json({
          available: false,
          error: "No compiled APK release found yet.",
        });
        return;
      }
      res.json({
        available: true,
        fileName: "SkyDive.apk",
        version: result.tag || "latest",
        sizeBytes: result.asset.size,
        downloadUrl: "/api/apk/download",
      });
    } catch {
      res.json({ available: false, error: "Unable to check APK release." });
    }
  });

  app.get("/api/apk/download", async (_req, res) => {
    try {
      const result = await fetchLatestApkAsset();
      if (!result.configured || !result.asset) {
        res.status(404).json({
          error: "The SkyDive Android build is not published yet.",
        });
        return;
      }

      const token = (process.env.GITHUB_TOKEN || "").trim();
      const assetHeaders: Record<string, string> = {
        Accept: "application/octet-stream",
        "User-Agent": "SkyDive-Server/1.0",
      };
      if (token) {
        assetHeaders.Authorization = `Bearer ${token}`;
      }

      const targetUrl = token ? result.asset.url : result.asset.browser_download_url;
      const fileRes = await fetch(targetUrl, {
        headers: assetHeaders,
        redirect: "follow",
      });

      if (!fileRes.ok || !fileRes.body) {
        res.status(502).json({ error: "Unable to retrieve the APK file right now." });
        return;
      }

      res.setHeader("Content-Type", "application/vnd.android.package-archive");
      res.setHeader("Content-Disposition", 'attachment; filename="SkyDive.apk"');
      if (result.asset.size > 0) {
        res.setHeader("Content-Length", String(result.asset.size));
      }

      const reader = fileRes.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
      res.end();
    } catch {
      if (!res.headersSent) {
        res.status(500).json({ error: "Download failed. Please try again later." });
      } else {
        res.end();
      }
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SkyDive server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
