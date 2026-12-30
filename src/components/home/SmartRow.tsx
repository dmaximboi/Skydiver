import React from "react";
import { Sparkles, Timer } from "lucide-react";
import { getInstalledDeviceApps } from "../../services/nativeBridge";
import { daypart, focusActive, getFocus, openApp, stopFocus, suggestedApps, suggestionsOn, useSmart } from "../../services/smart";

const GREETING = { morning: "This morning", afternoon: "This afternoon", evening: "This evening", night: "Tonight" };

/** The part of the home screen that changes with the time of day and focus mode. */
export const SmartRow: React.FC<{ onOpenSmart: () => void }> = ({ onOpenSmart }) => {
  useSmart();
  const installed = getInstalledDeviceApps();
  const apps = suggestionsOn()
    ? suggestedApps().flatMap((pkg) => installed.filter((a) => a.packageName === pkg))
    : [];
  const focusing = focusActive();
  const chip = "shrink-0 px-3 py-1.5 rounded-full border border-white/15 bg-black/50 text-[12px] text-white/90 inline-flex items-center gap-1.5";

  return (
    <div className="w-full">
      {apps.length > 0 && <p className="text-[10.5px] text-white/45 mb-1">{GREETING[daypart()]}</p>}
      <div className="flex gap-1.5 overflow-x-auto overscroll-x-contain">
        {focusing && (
          <button type="button" onClick={stopFocus} className={`${chip} !bg-white !text-black font-semibold`}>
            <Timer className="w-3.5 h-3.5" />
            Focus {Math.max(1, Math.ceil((getFocus().until - Date.now()) / 60_000))} min · End
          </button>
        )}
        {apps.map((a) => (
          <button key={a.packageName} type="button" onClick={() => openApp(a.packageName)} className={chip}>
            {a.label}
          </button>
        ))}
        <button type="button" onClick={onOpenSmart} className={chip}>
          <Sparkles className="w-3.5 h-3.5" />
          Smart
        </button>
      </div>
    </div>
  );
};
