import React, { useState } from "react";
import { reportContent } from "../services/report";

const REASONS = ["Offensive or hateful", "Sexual content", "Harmful or dangerous", "False or misleading", "Something else"];

export const ReportSheet: React.FC<{ content: string; model: string; onDone: () => void; onClose: () => void }> = ({ content, model, onDone, onClose }) => {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const send = async (reason: string) => {
    setBusy(true);
    setProblem("");
    try {
      await reportContent(reason, content, model);
      onDone();
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Could not send the report.");
      setBusy(false);
    }
  };
  return (
    <div className="fixed inset-0 z-[92] bg-black/50 flex items-end" onClick={onClose}>
      <div className="w-full rounded-t-3xl bg-white text-[#171717] p-4 space-y-1" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-[15px] font-bold">Report this AI content</h2>
        <p className="text-[12px] text-[#737373] pb-2">The reply text is sent to the SkyDive developer and then hidden here.</p>
        {REASONS.map((r) => (
          <button key={r} type="button" disabled={busy} onClick={() => send(r)} className="w-full text-left py-2.5 text-[14px] disabled:opacity-40">{r}</button>
        ))}
        {problem && <p className="text-[12px] text-red-700">{problem}</p>}
        <button type="button" onClick={onClose} className="w-full py-2.5 text-[13px] text-[#737373]">Cancel</button>
      </div>
    </div>
  );
};
