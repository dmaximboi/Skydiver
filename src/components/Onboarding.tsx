import React, { useState } from "react";
import { hasDevice } from "../services/device";
import { PermissionList } from "./PermissionList";

const KEY = "skydive_onboarded_v1";

function seen(): boolean {
  try {
    return Boolean(localStorage.getItem(KEY));
  } catch {
    return false;
  }
}

export const Onboarding: React.FC<{ name: string; onDone: (name: string) => void }> = ({ name, onDone }) => {
  const [open, setOpen] = useState(() => hasDevice() && !seen());
  const [draft, setDraft] = useState(name);
  if (!open) return null;

  const finish = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      // Storage unavailable: the screen will show again next time.
    }
    onDone(draft.trim());
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[95] bg-white text-[#171717] flex flex-col">
      <div className="flex-1 overflow-y-auto py-8">
        <div className="px-4">
          <h1 className="text-[24px] font-bold">Welcome to SkyDive</h1>
          <p className="mt-2 text-[13px] text-[#525252]">
            Choose what SkyDive may use. Everything is optional and you can change it in Settings. Anything you ask your
            AI about is sent to the AI provider whose key you add.
          </p>
          <label className="block mt-4 text-[12px] font-semibold">What should SkyDive call you?</label>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Your name"
            className="mt-1 w-full rounded-xl border border-[#D4D4D4] px-3 py-3 text-[14px]"
          />
        </div>
        <div className="mt-3">
          <PermissionList />
        </div>
      </div>
      <div className="p-4 border-t border-[#E5E5E5]">
        <button type="button" onClick={finish} className="w-full py-3.5 rounded-full bg-[#171717] text-white font-semibold">
          Continue
        </button>
      </div>
    </div>
  );
};
