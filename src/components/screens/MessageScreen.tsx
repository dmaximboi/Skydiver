import React, { useState } from "react";
import { ArrowLeft, Check, Send, User } from "lucide-react";
import type { SkyDiveContact } from "../../types/skydive";

interface MessageScreenProps {
  contacts: SkyDiveContact[];
  initialRecipient?: string;
  initialBody?: string;
  onDispatch: (channel: "sms" | "whatsapp" | "email", recipient: string, body: string) => boolean;
  onRequestContacts: () => void;
  onBack: () => void;
}

export const MessageScreen: React.FC<MessageScreenProps> = ({
  contacts,
  initialRecipient = "",
  initialBody = "",
  onDispatch,
  onRequestContacts,
  onBack,
}) => {
  const [selectedContact, setSelectedContact] = useState(
    initialRecipient || contacts[0]?.name || ""
  );
  const [channel, setChannel] = useState<"sms" | "whatsapp" | "email">("sms");
  const [body, setBody] = useState(initialBody);
  const [recipient, setRecipient] = useState(contacts.find((c) => c.name === initialRecipient)?.phone || initialRecipient);
  const [intentNotice, setIntentNotice] = useState<string | null>(null);

  const handleDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    const opened = onDispatch(channel, recipient.trim(), body.trim());
    const channelName = channel === "sms" ? "SMS app" : channel === "whatsapp" ? "WhatsApp" : "email app";
    setIntentNotice(opened
      ? `Opened ${channelName} with your draft. Review the recipient and press Send in that app.`
      : `Could not open ${channelName}. Check that a compatible app is installed and that the recipient is valid.`);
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
          <h1 className="text-[16px] font-bold tracking-tight">Message</h1>
          <p className="text-[11px] text-[#A3A3A3]">Draft & Intent Handoff</p>
        </div>
        <div className="w-10" />
      </header>

      <form onSubmit={handleDispatch} className="flex-1 flex flex-col p-4 gap-3.5 overflow-y-auto">
        <div>
          <label className="block text-[11px] font-semibold text-[#A3A3A3] mb-1.5">
            Supported Messaging Channel
          </label>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#262626]">
            {(
              [
                { id: "sms", label: "SMS" },
                { id: "whatsapp", label: "WhatsApp" },
                { id: "email", label: "Email" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChannel(opt.id)}
                className={`py-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
                  channel === opt.id
                    ? "bg-[#FFFFFF] text-[#171717]"
                    : "text-[#A3A3A3] hover:text-[#FFFFFF]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#A3A3A3] mb-1.5">
            Select Contact
          </label>
          {contacts.length === 0 ? (
            <button type="button" onClick={onRequestContacts} className="px-3 py-2 rounded-xl bg-[#262626] border border-[#404040] text-[11px] text-white">
              Allow access to device contacts
            </button>
          ) : (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {contacts.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => { setSelectedContact(c.name); setRecipient(c.phone); }}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-medium whitespace-nowrap flex items-center gap-1.5 border ${
                  selectedContact === c.name
                    ? "bg-[#FFFFFF] text-[#171717] border-[#FFFFFF]"
                    : "bg-[#262626] text-[#E5E5E5] border-[#404040]/50"
                }`}
              >
                <User className="w-3 h-3" />
                {c.name}
              </button>
            ))}
          </div>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#A3A3A3] mb-1.5">Recipient phone number or email</label>
          <input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="Enter recipient" className="w-full rounded-xl bg-[#262626] border border-[#404040]/50 px-3.5 py-3 text-[13px] text-white focus:outline-none focus:border-white" />
        </div>

        <div className="flex-1 flex flex-col">
          <label className="block text-[11px] font-semibold text-[#A3A3A3] mb-1.5">
            Message Draft
          </label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write or let AI draft your reply..."
            rows={7}
            className="flex-1 w-full rounded-2xl bg-[#262626] border border-[#404040]/50 p-3.5 text-[13.5px] text-[#FFFFFF] placeholder:text-[#A3A3A3] resize-none focus:outline-none focus:border-[#FFFFFF]"
          />
        </div>

        <p className="text-[11px] text-[#A3A3A3] leading-snug">
          Prepares safe Android messaging intents and never silently sends messages inside locked third-party apps without your confirmation.
        </p>

        {intentNotice && (
          <div className="rounded-xl bg-[#262626] border border-[#FFFFFF]/30 p-3 text-[12px] text-[#FFFFFF] flex items-start gap-2">
            <Check className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{intentNotice}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={!body.trim() || !recipient.trim()}
          className="w-full py-3 rounded-xl bg-[#FFFFFF] text-[#171717] text-[13px] font-bold flex items-center justify-center gap-2 disabled:opacity-40"
        >
          <Send className="w-4 h-4" />
          Open Messaging Intent
        </button>
      </form>
    </div>
  );
};
