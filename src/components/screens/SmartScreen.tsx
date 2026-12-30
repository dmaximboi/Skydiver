import React, { useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import type { AIProviderId, SkyDiveTask } from "../../types/skydive";
import { getInstalledDeviceApps } from "../../services/nativeBridge";
import { runAgent } from "../../services/aiService";
import { formatDue } from "../../services/schedule";
import {
  focusActive, forgetUsage, getFocus, getFolders, openApp, saveFocusApps, saveFolders,
  setSuggestionsOn, startFocus, stopFocus, suggestionsOn, useSmart, type AppFolder,
} from "../../services/smart";

export const BRIEFING_ID = "daily-briefing";
export const BRIEFING_PROMPT =
  "Give me my daily briefing: my pending tasks, today's calendar events (if calendar access is allowed), and the main news headlines. Use your tools to get them. Keep it short, in plain sentences.";

interface SmartScreenProps {
  tasks: SkyDiveTask[];
  provider: AIProviderId;
  onSetBriefing: (time: string | null) => void;
  onBriefNow: () => void;
  onBack: () => void;
}

const Card: React.FC<{ title: string; hint: string; children: React.ReactNode }> = ({ title, hint, children }) => (
  <section className="rounded-2xl bg-white border border-[#E5E5E5] p-4 space-y-3">
    <div>
      <h2 className="text-[15px] font-bold">{title}</h2>
      <p className="text-[12px] text-[#737373]">{hint}</p>
    </div>
    {children}
  </section>
);

const primary = "px-4 py-2 rounded-full bg-[#171717] text-white text-[12.5px] font-semibold disabled:opacity-40";

export const SmartScreen: React.FC<SmartScreenProps> = ({ tasks, provider, onSetBriefing, onBriefNow, onBack }) => {
  useSmart();
  const installed = getInstalledDeviceApps();
  const focus = getFocus();
  const folders = getFolders();
  const briefing = tasks.find((t) => t.id === BRIEFING_ID && !t.completed);
  const [minutes, setMinutes] = useState(30);
  const [filter, setFilter] = useState("");
  const [time, setTime] = useState(briefing?.dueAt ? new Date(briefing.dueAt).toTimeString().slice(0, 5) : "07:00");
  const [sorting, setSorting] = useState(false);
  const [problem, setProblem] = useState("");
  const [editing, setEditing] = useState(false);

  const toggle = (pkg: string) =>
    saveFocusApps(focus.apps.includes(pkg) ? focus.apps.filter((p) => p !== pkg) : [...focus.apps, pkg]);

  const organise = async () => {
    setSorting(true);
    setProblem("");
    try {
      const names = installed.map((a) => a.label);
      const out = await runAgent({
        provider,
        system:
          'You sort phone apps into 3 to 8 folders by purpose. Reply with JSON only: {"folders":[{"name":"Work","apps":["exact app name"]}]}. Use every app once.',
        turns: [{ role: "user", content: JSON.stringify(names) }],
      });
      const parsed = JSON.parse(out.reply.slice(out.reply.indexOf("{"), out.reply.lastIndexOf("}") + 1));
      const left = new Map(installed.map((a) => [a.label, a.packageName]));
      const next: AppFolder[] = parsed.folders.map((f: { name: string; apps: string[] }) => ({
        name: String(f.name),
        apps: f.apps.flatMap((label) => {
          const pkg = left.get(label);
          left.delete(label);
          return pkg ? [pkg] : [];
        }),
      }));
      if (left.size) next.push({ name: "Other", apps: [...left.values()] });
      saveFolders(next.filter((f) => f.apps.length));
    } catch (err) {
      setProblem(err instanceof SyntaxError ? "The AI reply could not be read. Try again." : err instanceof Error ? err.message : "Could not organise apps.");
    } finally {
      setSorting(false);
    }
  };

  const move = (pkg: string, to: string) =>
    saveFolders(
      folders
        .map((f) => ({ ...f, apps: f.name === to ? [...f.apps.filter((p) => p !== pkg), pkg] : f.apps.filter((p) => p !== pkg) }))
        .filter((f) => f.apps.length)
    );

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717]">
      <header className="flex items-center gap-2 px-3 py-3 bg-white border-b border-[#E5E5E5] shrink-0">
        <button type="button" onClick={onBack} aria-label="Back" className="w-10 h-10 flex items-center justify-center">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-[16px] font-bold">Smart launcher</h1>
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 skydive-scroll">
        <Card title="Focus mode" hint="Pauses the apps you pick when you open them from SkyDive. Recent apps and notifications are not blocked.">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[15, 30, 60, 120].map((m) => (
              <button key={m} type="button" onClick={() => setMinutes(m)} className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border ${minutes === m ? "bg-[#171717] text-white border-[#171717]" : "border-[#E5E5E5]"}`}>
                {m} min
              </button>
            ))}
          </div>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find an app to pause" className="w-full rounded-xl border border-[#E5E5E5] px-3 py-2 text-[13px]" />
          <div className="max-h-44 overflow-y-auto">
            {installed
              .filter((a) => a.label.toLowerCase().includes(filter.toLowerCase()))
              .map((a) => (
                <label key={a.packageName} className="flex items-center gap-2 py-1.5 text-[13px]">
                  <input type="checkbox" checked={focus.apps.includes(a.packageName)} onChange={() => toggle(a.packageName)} />
                  {a.label}
                </label>
              ))}
          </div>
          {focusActive() ? (
            <button type="button" onClick={stopFocus} className={primary}>End focus</button>
          ) : (
            <button type="button" disabled={!focus.apps.length} onClick={() => startFocus(minutes, focus.apps)} className={primary}>
              Start focus ({focus.apps.length} apps)
            </button>
          )}
        </Card>

        <Card title="Smart home screen" hint="Suggests the apps you usually open at this time of day. Counted on this phone only.">
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={suggestionsOn()} onChange={(e) => setSuggestionsOn(e.target.checked)} />
            Show suggestions on home
          </label>
          <button type="button" onClick={forgetUsage} className="text-[12px] text-[#737373] underline">Forget what it has counted</button>
        </Card>

        <Card title="Daily briefing" hint="Tasks, calendar, weather and news, written by your AI. If Android has closed SkyDive, it runs when you next open it.">
          <div className="flex items-center gap-2 flex-wrap">
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="rounded-xl border border-[#E5E5E5] px-3 py-1.5 text-[13px]" />
            <button type="button" onClick={() => onSetBriefing(time)} className={primary}>{briefing ? "Update time" : "Turn on"}</button>
            {briefing && <button type="button" onClick={() => onSetBriefing(null)} className="text-[12px] text-[#737373] underline">Turn off</button>}
          </div>
          {briefing?.dueAt && <p className="text-[12px] text-[#525252]">Next: {formatDue(briefing.dueAt, "daily")}</p>}
          <button type="button" onClick={onBriefNow} className="text-[12.5px] font-semibold underline">Brief me now</button>
        </Card>

        <Card title="App folders" hint="Your AI provider receives the names of your apps to sort them.">
          <div className="flex items-center gap-3">
            <button type="button" disabled={sorting || !installed.length} onClick={organise} className={primary}>
              {sorting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Organise with AI"}
            </button>
            {folders.length > 0 && (
              <button type="button" onClick={() => setEditing((v) => !v)} className="text-[12px] underline">{editing ? "Done" : "Move apps"}</button>
            )}
          </div>
          {problem && <p className="text-[12px] text-red-700">{problem}</p>}
          {folders.map((folder) => (
            <div key={folder.name}>
              <p className="text-[12.5px] font-bold mb-1">{folder.name}</p>
              <div className="flex flex-wrap gap-1.5">
                {folder.apps.map((pkg) => {
                  const app = installed.find((a) => a.packageName === pkg);
                  if (!app) return null;
                  return editing ? (
                    <label key={pkg} className="text-[12px] rounded-xl border border-[#E5E5E5] px-2 py-1">
                      {app.label}{" "}
                      <select value={folder.name} onChange={(e) => move(pkg, e.target.value)} className="bg-transparent">
                        {folders.map((f) => <option key={f.name}>{f.name}</option>)}
                      </select>
                    </label>
                  ) : (
                    <button key={pkg} type="button" onClick={() => openApp(pkg)} className="px-3 py-1.5 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] text-[12px]">
                      {app.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};
