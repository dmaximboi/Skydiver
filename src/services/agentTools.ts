import type { MutableRefObject, Dispatch, SetStateAction } from "react";
import type { AIProviderId, PlannedToolCall, SkyDiveArtifact, SkyDiveNote, SkyDiveTask } from "../types/skydive";
import { generateImage, type ToolOutcome } from "./aiService";
import { getInstalledDeviceApps } from "./nativeBridge";
import { getFocus, startFocus, stopFocus } from "./smart";
import { createArtifactRecord } from "./ArtifactManager";
import { downscaleImage, loadImage, saveImage } from "./blobStore";
import { loadNews } from "./news";
import { formatDue } from "./schedule";
import { system } from "./system";
import { fetchImageBlob, readPage, searchImages, searchWeb } from "./web";

export interface ToolContext {
  notes: MutableRefObject<SkyDiveNote[]>;
  tasks: MutableRefObject<SkyDiveTask[]>;
  artifacts: MutableRefObject<SkyDiveArtifact[]>;
  setNotes: Dispatch<SetStateAction<SkyDiveNote[]>>;
  setTasks: Dispatch<SetStateAction<SkyDiveTask[]>>;
  setArtifacts: Dispatch<SetStateAction<SkyDiveArtifact[]>>;
  saveFile: (file: SkyDiveArtifact, previous?: SkyDiveArtifact) => void;
  /** Pages the model may open: only ones found by search or typed by the user. */
  seenUrls: Set<string>;
  /** Pictures shown in the reply. */
  shownImages: string[];
  takePhoto: () => Promise<string | null>;
  /** True when nobody is watching this chat, so nothing may pop up. */
  background: () => boolean;
  openStudio: (artifactId: string) => void;
  provider: AIProviderId;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
const ok = (output: string): ToolOutcome => ({ output });
const newId = (kind: string) => `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

function findNote(ctx: ToolContext, query: string) {
  const q = query.toLowerCase();
  return (
    ctx.notes.current.find((n) => n.id === query || n.title.toLowerCase() === q) ??
    ctx.notes.current.find((n) => q && n.title.toLowerCase().includes(q))
  );
}

const pathOf = (a: SkyDiveArtifact) => `${a.folder}/${a.name}`;

function findFile(ctx: ToolContext, query: string) {
  const q = query.toLowerCase().replace(/^\//, "");
  return (
    ctx.artifacts.current.find((a) => pathOf(a).toLowerCase() === q || a.uri.toLowerCase() === q) ??
    ctx.artifacts.current.find((a) => a.name.toLowerCase() === q)
  );
}

function confirmDelete(ctx: ToolContext, what: string): ToolOutcome | null {
  if (ctx.background()) return ok("Not deleted: the user is not watching. Ask them to request it again in the open chat.");
  return window.confirm(`Delete ${what}?`) ? null : ok("The user chose not to delete it.");
}

async function collectImages(ctx: ToolContext, args: Record<string, unknown>): Promise<string[]> {
  const ids: string[] = [];
  for (const id of list(args.imageIds)) if (await loadImage(id)) ids.push(id);
  for (const url of list(args.imageUrls).slice(0, 6)) {
    if (!ctx.seenUrls.has(url)) continue;
    ids.push(await saveImage(await downscaleImage(await fetchImageBlob(url), 1024)));
  }
  return ids;
}

/** Returns null when the tool is one the launcher handles elsewhere. */
export async function runTool(call: PlannedToolCall, ctx: ToolContext): Promise<ToolOutcome | null> {
  const args = call.arguments || {};
  switch (call.name) {
    case "web_search": {
      const results = await searchWeb(str(args.query));
      results.forEach((r) => ctx.seenUrls.add(r.url));
      return ok(results.length ? results.map((r) => `${r.title}\n${r.url}\n${r.snippet}`).join("\n\n") : "No results.");
    }
    case "read_web_page": {
      const url = str(args.url);
      if (!ctx.seenUrls.has(url)) return ok("Only pages from a search, the news or the user's own message can be opened.");
      return ok((await readPage(url)) || "The page has no readable text.");
    }
    case "get_news": {
      const category = str(args.category).toLowerCase();
      const q = str(args.query).toLowerCase();
      const items = (await loadNews())
        .filter((n) => !category || n.category.toLowerCase() === category)
        .filter((n) => !q || `${n.title} ${n.summary}`.toLowerCase().includes(q))
        .slice(0, 20);
      items.forEach((n) => ctx.seenUrls.add(n.url));
      return ok(items.length ? items.map((n) => `[${n.category}] ${n.title}\n${n.summary}\n${n.url}`).join("\n\n") : "No matching news.");
    }
    case "find_images": {
      const images = await searchImages(str(args.query));
      images.forEach((i) => ctx.seenUrls.add(i.url));
      for (const image of images.slice(0, 3)) {
        try {
          ctx.shownImages.push(await saveImage(await downscaleImage(await fetchImageBlob(image.url), 800)));
        } catch {
          // Skip pictures that will not load.
        }
      }
      return ok(images.length ? images.map((i) => `${i.title} (by ${i.credit})\n${i.url}`).join("\n\n") : "No pictures found.");
    }
    case "generate_image": {
      const url = await generateImage(str(args.prompt), ctx.provider);
      const id = await saveImage(await downscaleImage(await (await fetch(url)).blob(), 1280));
      ctx.shownImages.push(id);
      return ok(`Made a picture of: ${str(args.prompt).replace(/\s+/g, " ").slice(0, 90)}\nIt is shown to the user. Image id ${id}.`);
    }
    case "set_focus": {
      const minutes = Number(args.minutes) || 0;
      if (minutes <= 0) {
        stopFocus();
        return ok("Focus mode ended.");
      }
      const wanted = list(args.apps).map((n) => n.toLowerCase());
      const found = getInstalledDeviceApps().filter((x) => wanted.includes(x.label.toLowerCase())).map((x) => x.packageName);
      const apps = found.length ? found : getFocus().apps;
      if (!apps.length) return ok("No apps chosen. Ask which apps to pause.");
      startFocus(Math.min(minutes, 720), apps);
      return ok(`Focus mode is on for ${minutes} minutes, pausing ${apps.length} apps.`);
    }
    case "take_photo": {
      if (ctx.background()) return ok("The camera can only open while the user is watching.");
      const url = await ctx.takePhoto();
      if (!url) return ok("The user closed the camera without taking a picture.");
      const id = await saveImage(url);
      ctx.shownImages.push(id);
      return { output: `Photo taken. Its image id is ${id}.`, images: [url] };
    }
    case "create_note": {
      const note: SkyDiveNote = {
        id: newId("note"),
        title: str(args.title) || "Note",
        content: str(args.content),
        pinned: Boolean(args.pinned),
        images: await collectImages(ctx, args),
        source: "ai",
        category: "Assistant",
        updatedAt: "Just now",
      };
      ctx.notes.current = [note, ...ctx.notes.current];
      ctx.setNotes((prev) => [note, ...prev]);
      return ok(`Saved note "${note.title}"${note.images!.length ? ` with ${note.images!.length} picture(s)` : ""}.`);
    }
    case "list_notes":
      return ok(ctx.notes.current.map((n) => `${n.id}: ${n.title}`).join("\n") || "No notes.");
    case "read_note": {
      const note = findNote(ctx, str(args.titleOrId));
      if (!note) return ok("No such note.");
      const images = (await Promise.all((note.images ?? []).slice(0, 4).map(loadImage))).filter(Boolean);
      return { output: `${note.title}\n${note.content.slice(0, 12000)}\nImage ids: ${(note.images ?? []).join(", ") || "none"}`, images };
    }
    case "update_note": {
      const note = findNote(ctx, str(args.titleOrId));
      if (!note) return ok("No such note.");
      const content = str(args.content);
      const next: SkyDiveNote = {
        ...note,
        title: str(args.title) || note.title,
        content: !content ? note.content : args.append ? `${note.content}\n${content}` : content,
        htmlContent: undefined,
        images: [...(note.images ?? []), ...(await collectImages(ctx, args))],
        updatedAt: "Just now",
      };
      ctx.notes.current = ctx.notes.current.map((n) => (n.id === note.id ? next : n));
      ctx.setNotes((prev) => prev.map((n) => (n.id === note.id ? next : n)));
      return ok(`Updated "${next.title}".`);
    }
    case "delete_note": {
      const note = findNote(ctx, str(args.titleOrId));
      if (!note) return ok("No such note.");
      const refused = confirmDelete(ctx, `the note "${note.title}"`);
      if (refused) return refused;
      ctx.notes.current = ctx.notes.current.filter((n) => n.id !== note.id);
      ctx.setNotes((prev) => prev.filter((n) => n.id !== note.id));
      return ok(`Deleted "${note.title}".`);
    }
    case "create_task": {
      const parsed = Date.parse(str(args.dueAt));
      const dueAt = Number.isNaN(parsed) ? undefined : parsed;
      const repeat = args.repeat === "daily" || args.repeat === "weekly" ? args.repeat : "none";
      const task: SkyDiveTask = {
        id: newId("task"),
        title: str(args.title) || "Task",
        description: str(args.description),
        completed: false,
        dueAt,
        repeat,
        action: str(args.action) || undefined,
        dueLabel: dueAt ? formatDue(dueAt, repeat) : "Anytime",
        source: "ai",
        createdAt: "Just now",
      };
      ctx.tasks.current = [task, ...ctx.tasks.current];
      ctx.setTasks((prev) => [task, ...prev]);
      return ok(dueAt ? `Scheduled "${task.title}" for ${task.dueLabel}.` : `Added "${task.title}" with no alert time.`);
    }
    case "delete_task": {
      const q = str(args.titleQuery).toLowerCase();
      const task = ctx.tasks.current.find((t) => q && t.title.toLowerCase().includes(q));
      if (!task) return ok("No such task.");
      const refused = confirmDelete(ctx, `the task "${task.title}"`);
      if (refused) return refused;
      ctx.tasks.current = ctx.tasks.current.filter((t) => t.id !== task.id);
      ctx.setTasks((prev) => prev.filter((t) => t.id !== task.id));
      return ok(`Deleted "${task.title}".`);
    }
    case "list_calendar_events": {
      if (!system.hasCalendar()) {
        system.requestCalendar();
        return ok("Calendar is not connected. The user must allow it (Settings > Connections) and ask again.");
      }
      const events = system.listEvents(Math.min(90, Number(args.days) || 7));
      return ok(events.map((e) => `${formatDue(e.start)}: ${e.title}${e.location ? ` @ ${e.location}` : ""}`).join("\n") || "No events.");
    }
    case "create_calendar_event": {
      if (!system.hasCalendar()) {
        system.requestCalendar();
        return ok("Calendar is not connected. The user must allow it (Settings > Connections) and ask again.");
      }
      const start = Date.parse(str(args.start));
      if (Number.isNaN(start)) return ok("The start time was not understood.");
      const end = Date.parse(str(args.end)) || start + 3_600_000;
      const done = system.createEvent(str(args.title), start, end, str(args.notes), str(args.location));
      return ok(done ? `Added "${str(args.title)}" on ${formatDue(start)}.` : "The event could not be added: no writable calendar.");
    }
    case "draft_email": {
      if (ctx.background()) return ok(`Draft not opened because the user is away. Give them the text:\nSubject: ${str(args.subject)}\n${str(args.body)}`);
      const opened = system.emailDraft(str(args.to), str(args.subject), str(args.body));
      return ok(opened ? "The draft is open in the email app for the user to check and send." : "No email app could open the draft.");
    }
    case "list_files":
      return ok(ctx.artifacts.current.map((a) => `${pathOf(a)} (${a.sizeBytes} bytes)`).join("\n") || "Studio is empty.");
    case "read_file": {
      const file = findFile(ctx, str(args.path));
      return ok(file ? file.content.slice(0, 40000) : "No such file. Call list_files to see the paths.");
    }
    case "write_files": {
      const files = Array.isArray(args.files) ? (args.files as Array<{ path?: string; content?: string }>) : [];
      const written: SkyDiveArtifact[] = [];
      for (const entry of files.slice(0, 60)) {
        const parts = str(entry.path).split("/").filter((p) => p && p !== "." && p !== "..");
        const name = parts.pop();
        if (!name) continue;
        const created = createArtifactRecord({ name, folder: parts.join("/") || "Documents", content: str(entry.content), origin: "skydive-ai" });
        const existing = findFile(ctx, pathOf(created));
        const next = existing ? { ...created, id: existing.id, createdAt: existing.createdAt } : created;
        ctx.artifacts.current = [next, ...ctx.artifacts.current.filter((a) => a.id !== next.id)];
        ctx.saveFile(next, existing);
        written.push(next);
      }
      if (!written.length) return ok("No files were written.");
      const main = written.find((f) => /\.(html|jsx|tsx)$/.test(f.name)) ?? written[0];
      ctx.openStudio(main.id);
      return ok(`Wrote ${written.map(pathOf).join(", ")}.`);
    }
    case "delete_file": {
      const file = findFile(ctx, str(args.path));
      if (!file) return ok("No such file.");
      const refused = confirmDelete(ctx, pathOf(file));
      if (refused) return refused;
      ctx.artifacts.current = ctx.artifacts.current.filter((a) => a.id !== file.id);
      ctx.setArtifacts((prev) => prev.filter((a) => a.id !== file.id));
      return ok(`Deleted ${pathOf(file)}.`);
    }
    default:
      return null;
  }
}

/** Short words for what the assistant is doing right now. */
export const TOOL_STATUS: Record<string, string> = {
  web_search: "Searching the web",
  read_web_page: "Reading the page",
  get_news: "Gathering the news",
  find_images: "Looking for pictures",
  take_photo: "Waiting for your photo",
  generate_image: "Painting your picture",
  set_focus: "Setting up focus",
  write_files: "Writing files",
  read_file: "Reading your file",
  create_note: "Saving a note",
  create_task: "Scheduling",
  create_calendar_event: "Adding to your calendar",
  draft_email: "Drafting your email",
};
