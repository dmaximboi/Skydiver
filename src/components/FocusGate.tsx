import React, { useEffect, useState } from "react";
import { getInstalledDeviceApps } from "../services/nativeBridge";
import { openApp } from "../services/smart";

/** Shown when a paused app is tapped during focus: pause, say why, then decide. */
export const FocusGate: React.FC = () => {
  const [pkg, setPkg] = useState("");
  const [reason, setReason] = useState("");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    const show = (e: Event) => {
      setPkg((e as CustomEvent<string>).detail);
      setReason("");
      setWait(10);
    };
    window.addEventListener("skydive-focus-block", show);
    return () => window.removeEventListener("skydive-focus-block", show);
  }, []);

  useEffect(() => {
    if (!pkg || wait <= 0) return;
    const timer = window.setTimeout(() => setWait((n) => n - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [pkg, wait]);

  if (!pkg) return null;
  const label = getInstalledDeviceApps().find((a) => a.packageName === pkg)?.label ?? "This app";

  return (
    <div className="fixed inset-0 z-[95] bg-[#0A0A0A] text-white flex flex-col justify-center gap-4 px-7">
      <h2 className="text-[24px] font-bold">{label} is paused for focus</h2>
      <p className="text-[14px] text-white/60">Why do you need it right now?</p>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={2}
        className="rounded-2xl bg-white/10 p-3 text-[14px] focus:outline-none"
      />
      <button type="button" onClick={() => setPkg("")} className="py-3 rounded-full bg-white text-black text-[14px] font-semibold">
        Stay focused
      </button>
      <button
        type="button"
        disabled={wait > 0 || !reason.trim()}
        onClick={() => {
          openApp(pkg, true);
          setPkg("");
        }}
        className="py-3 text-[13px] text-white/70 disabled:opacity-35"
      >
        {wait > 0 ? `Open anyway (${wait})` : "Open anyway"}
      </button>
    </div>
  );
};
