import React, { useEffect, useState } from "react";
import { bridgeToken } from "../services/bridgeToken";

const LATEST = "https://api.github.com/repos/dmaximboi/Skydiver/releases/latest";

/** "banner" appears only when a newer build exists; "settings" also reports the current state. */
export const UpdateButton: React.FC<{ variant: "banner" | "settings" }> = ({ variant }) => {
  // Google Play updates the Play build itself.
  const current = window.NativeLauncher?.isPlayBuild?.() ? 0 : window.NativeLauncher?.versionCode?.() ?? 0;
  const [latest, setLatest] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState(false);

  const check = () => {
    setFailed(false);
    setLatest(null);
    fetch(LATEST, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((release) => {
        const build = Number(/build (\d+)/.exec(release.name || "")?.[1]);
        if (build) setLatest(build);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  };

  useEffect(() => {
    if (current) check();
  }, []);

  if (!current) return null;
  const available = latest !== null && latest > current;
  const install = () => window.NativeLauncher?.installUpdate?.(bridgeToken);

  if (variant === "banner") {
    if (!available || hidden) return null;
    return (
      <div className="fixed left-3 right-3 bottom-4 z-[90] flex items-center gap-2 rounded-2xl bg-[#171717] text-white border border-white/15 p-3 shadow-2xl">
        <span className="flex-1 text-[13px] font-semibold">New SkyDive update (build {latest})</span>
        <button type="button" onClick={() => setHidden(true)} className="px-3 py-2 text-[12px] text-white/60">Later</button>
        <button type="button" onClick={install} className="px-4 py-2 rounded-full bg-white text-black text-[12px] font-semibold">Update</button>
      </div>
    );
  }

  return (
    <button type="button" onClick={available ? install : check} className="w-full text-left px-4 py-3">
      <span className="block text-[14px] font-medium">{available ? "Install update" : "Check for updates"}</span>
      <span className="block text-[12px] text-[#737373]">
        {available ? `Build ${latest} is ready. You have build ${current}.`
          : failed ? "Could not check. Tap to try again."
          : latest === null ? "Checking..."
          : `You have the latest version (build ${current}).`}
      </span>
    </button>
  );
};
