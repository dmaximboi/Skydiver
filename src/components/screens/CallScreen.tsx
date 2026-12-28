import React, { useMemo, useState } from "react";
import { ArrowLeft, Delete, Phone, Search, ShieldAlert } from "lucide-react";
import type { SkyDiveContact } from "../../types/skydive";

interface CallScreenProps {
  contacts: SkyDiveContact[];
  contactsPermitted: boolean;
  initialQuery?: string;
  onGrantPermission: () => void;
  onDial: (number: string) => boolean;
  onBack: () => void;
}

export const CallScreen: React.FC<CallScreenProps> = ({
  contacts,
  contactsPermitted,
  initialQuery = "",
  onGrantPermission,
  onDial,
  onBack,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [dialedNumber, setDialedNumber] = useState("");
  const [dialNotice, setDialNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q)
    );
  }, [contacts, query]);

  const triggerDialer = (target: string, label?: string) => {
    const opened = onDial(target);
    setDialNotice(opened
      ? `Opened the Android dialler for ${label ? `${label} (${target})` : target}. No call was placed.`
      : "The Android dialler could not be opened. Check that a dialler app is installed.");
  };

  return (
    <div className="flex flex-col h-full bg-[#171717] text-[#FFFFFF]">
      <header className="flex items-center justify-between px-4 py-3 border-b border-[#262626] shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home"
          className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#262626]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <h1 className="text-[16px] font-bold tracking-tight">Call</h1>
          <p className="text-[11px] text-[#A3A3A3]">Contacts & Dialer</p>
        </div>
        <div className="w-10" />
      </header>

      {dialNotice && (
        <div className="mx-4 mt-3 rounded-2xl bg-[#FFFFFF] text-[#171717] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px] font-semibold">
          <span className="truncate">{dialNotice}</span>
          <button
            type="button"
            onClick={() => setDialNotice(null)}
            className="text-[11px] underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {!contactsPermitted ? (
        <div className="m-4 rounded-2xl bg-[#262626] border border-[#404040] p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-[#FFFFFF] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-[14px] font-bold">Contacts Permission Required</h2>
              <p className="text-[12px] text-[#A3A3A3] mt-1">
                Allow SkyDive to read your contacts so you can search names and numbers. You can deny this and still use the manual keypad.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGrantPermission}
            className="w-full py-2 rounded-xl bg-[#FFFFFF] text-[#171717] text-[12.5px] font-semibold"
          >
            Grant Contacts Access
          </button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-4 pb-2 shrink-0">
            <div className="flex items-center gap-2 rounded-full bg-[#262626] border border-[#404040]/50 px-3.5 py-2">
              <Search className="w-4 h-4 text-[#A3A3A3]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search contacts..."
                className="flex-1 bg-transparent text-[13px] text-[#FFFFFF] placeholder:text-[#A3A3A3] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 space-y-2 skydive-scroll skydive-scroll-dark">
            {filtered.map((contact) => (
              <button
                key={contact.id}
                type="button"
                onClick={() => triggerDialer(contact.phone, contact.name)}
                className="w-full rounded-2xl bg-[#262626]/70 border border-[#262626] p-3 flex items-center justify-between gap-3 hover:bg-[#262626] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#FFFFFF] text-[#171717] flex items-center justify-center font-bold text-[14px] shrink-0">
                    {contact.name[0]}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold truncate">
                      {contact.name}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[#A3A3A3] truncate">
                      {contact.phone} · {contact.role}
                    </p>
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#FFFFFF] text-[#171717] flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Monochrome Keypad */}
      <div className="p-4 pt-2 border-t border-[#262626] bg-[#000000] shrink-0">
        <div className="flex items-center justify-between px-2 pb-2">
          <span className="font-mono-tabular text-[18px] font-semibold tracking-wider text-[#FFFFFF] min-h-[26px]">
            {dialedNumber || "Dial number..."}
          </span>
          {dialedNumber && (
            <button
              type="button"
              onClick={() => setDialedNumber((d) => d.slice(0, -1))}
              aria-label="Backspace digit"
              className="p-1.5 text-[#A3A3A3] hover:text-[#FFFFFF]"
            >
              <Delete className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setDialedNumber((d) => d + key)}
                className="py-2 rounded-xl bg-[#171717] border border-[#262626] font-mono-tabular text-[15px] font-semibold hover:bg-[#262626] active:scale-95"
              >
                {key}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          disabled={!dialedNumber}
          onClick={() => triggerDialer(dialedNumber)}
          className="w-full mt-2 py-2.5 rounded-xl bg-[#FFFFFF] text-[#171717] text-[13px] font-bold flex items-center justify-center gap-2 disabled:opacity-35"
        >
          <Phone className="w-4 h-4" />
          Open Android Dialer
        </button>
      </div>
    </div>
  );
};
