import { ImageViewer } from "../ImageViewer";
import { ReportSheet } from "../ReportSheet";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, FileText, Paperclip, Plus, Search, Square, Trash2, Wrench, X } from "lucide-react";
import type { AIProviderId, ChatMessage, SkyDiveConversation } from "../../types/skydive";
import { BrandLogo } from "../common/BrandLogo";
import { StoredImage } from "../common/StoredImage";
import { ThinkingWords } from "../common/ThinkingWords";
import { downscaleImage } from "../../services/blobStore";

type Attachment = { name: string; image?: string; text?: string };

interface ConversationsScreenProps {
  conversations: SkyDiveConversation[];
  activeId: string;
  activeProvider: AIProviderId;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onSwitchProvider: (provider: AIProviderId) => void;
  onSendMessage: (conversationId: string, text: string, images: string[], files: Array<{ name: string; text: string }>) => void;
  onStop: (conversationId: string) => void;
  onReported: (conversationId: string, messageId: string) => void;
  /** Chats waiting for an answer, with what the assistant is doing. */
  pending: Record<string, string>;
  /** Content shared into SkyDive from another app. */
  shared: { text: string; files: Array<{ name: string; type: string; base64: string }> } | null;
  onSharedUsed: () => void;
  onBack: () => void;
}

async function readAttachment(file: File): Promise<Attachment> {
  if (file.type.startsWith("image/") && !file.type.includes("svg")) {
    return { name: file.name, image: await downscaleImage(file) };
  }
  const { extractFileText } = await import("../../services/DocumentParserService");
  return { name: file.name, text: await extractFileText(file) };
}

const Bubble = React.memo(({ msg, onView, onReport }: { msg: ChatMessage; onView: (msg: ChatMessage, imageId: string) => void; onReport: (msg: ChatMessage) => void }) =>
  msg.reported ? (
    <p className="text-[12px] italic text-[#737373] px-1">You reported this reply. It is hidden.</p>
  ) : (
  <div className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}>
    <div
      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed select-text ${
        msg.role === "user" ? "bg-[#171717] text-[#FFFFFF]" : "bg-[#FFFFFF] text-[#171717] border border-[#E5E5E5]"
      }`}
    >
      {msg.images && (
        <div className="flex flex-wrap gap-1.5 mb-1.5">
          {msg.images.map((id) => (
            <button key={id} type="button" onClick={() => onView(msg, id)} aria-label="Open picture">
              <StoredImage id={id} className="max-h-40 rounded-xl object-cover" />
            </button>
          ))}
        </div>
      )}
      {msg.files?.map((f) => (
        <p key={f.name} className="flex items-center gap-1.5 text-[11.5px] opacity-80 mb-1">
          <FileText className="w-3 h-3" /> {f.name}
        </p>
      ))}
      <p className="whitespace-pre-wrap break-words">{msg.content}</p>
      {msg.toolsExecuted && (
        <div className="mt-2 pt-2 border-t border-[#E5E5E5] space-y-1">
          {msg.toolsExecuted.map((tool, i) => (
            <p key={i} className="flex items-center gap-1.5 text-[11px] text-[#525252]">
              <Wrench className="w-3 h-3 shrink-0" />
              <span className="truncate">{tool.summary}</span>
            </p>
          ))}
        </div>
      )}
    </div>
    <span className="text-[10px] text-[#A3A3A3] mt-1 px-1">
      {msg.timestamp}
      {msg.role === "assistant" && (
        <button type="button" onClick={() => onReport(msg)} className="ml-3 underline">Report</button>
      )}
    </span>
  </div>
  )
);

export const ConversationsScreen: React.FC<ConversationsScreenProps> = ({
  conversations,
  activeId,
  activeProvider,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onSwitchProvider,
  onSendMessage,
  onStop,
  onReported,
  pending,
  shared,
  onSharedUsed,
  onBack,
}) => {
  const [viewMode, setViewMode] = useState<"thread" | "list">("thread");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [problem, setProblem] = useState("");
  const [viewing, setViewing] = useState<{ msg: ChatMessage; id: string } | null>(null);
  const [reporting, setReporting] = useState<ChatMessage | null>(null);
  const view = React.useCallback((msg: ChatMessage, id: string) => setViewing({ msg, id }), []);
  const endRef = useRef<HTMLDivElement>(null);

  // A new chat is not in the list until its first message is sent.
  const activeConv = conversations.find((c) => c.id === activeId) ?? null;
  const busy = activeId in pending;
  const count = activeConv?.messages.length ?? 0;

  useLayoutEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [activeId, count, busy, viewMode]);

  const attach = async (files: File[]) => {
    setProblem("");
    for (const file of files.slice(0, 6)) {
      try {
        const next = await readAttachment(file);
        setAttachments((prev) => [...prev, next]);
      } catch (err) {
        setProblem(err instanceof Error ? err.message : `Could not read ${file.name}.`);
      }
    }
  };

  useEffect(() => {
    if (!shared) return;
    setViewMode("thread");
    if (shared.text) setDraft(shared.text);
    void attach(
      shared.files.map(
        (f) => new File([Uint8Array.from(atob(f.base64), (c) => c.charCodeAt(0))], f.name, { type: f.type })
      )
    );
    onSharedUsed();
  }, [shared]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) => c.title.toLowerCase().includes(q) || c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, search]);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || (!draft.trim() && !attachments.length)) return;
    onSendMessage(
      activeId,
      draft.trim(),
      attachments.flatMap((a) => (a.image ? [a.image] : [])),
      attachments.flatMap((a) => (a.text !== undefined ? [{ name: a.name, text: a.text.slice(0, 40000) }] : []))
    );
    setDraft("");
    setAttachments([]);
  };

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717]">
      <header className="flex items-center justify-between px-4 py-3 bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
        <button
          type="button"
          onClick={viewMode === "list" ? () => setViewMode("thread") : onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full flex items-center justify-center"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button type="button" onClick={() => setViewMode((v) => (v === "thread" ? "list" : "thread"))} className="text-center min-w-0 px-2">
          <h1 className="text-[15px] font-bold tracking-tight truncate">
            {viewMode === "list" ? "Conversations" : activeConv?.title || "New Conversation"}
          </h1>
          <p className="text-[10.5px] text-[#A3A3A3]">
            {viewMode === "list" ? `${conversations.length} saved on this phone` : "Tap for all chats"}
          </p>
        </button>
        <button
          type="button"
          onClick={() => {
            onNewConversation();
            setViewMode("thread");
          }}
          aria-label="Start new conversation"
          className="w-10 h-10 rounded-full bg-[#171717] text-[#FFFFFF] flex items-center justify-center"
        >
          <Plus className="w-4 h-4" />
        </button>
      </header>

      {viewMode === "list" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-4 pb-2 space-y-2 shrink-0">
            <div className="flex items-center gap-2 rounded-full bg-[#FFFFFF] border border-[#E5E5E5] px-3.5 py-2">
              <Search className="w-4 h-4 text-[#A3A3A3]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chats..." className="flex-1 bg-transparent text-[13px] focus:outline-none" />
            </div>
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-[11px] text-[#A3A3A3] mr-1">Provider</span>
              {(["gemini", "claude", "openai", "deepseek"] as AIProviderId[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onSwitchProvider(p)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize ${activeProvider === p ? "bg-[#171717] text-white" : "bg-[#E5E5E5]"}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-2 skydive-scroll">
            {filteredList.map((conv) => (
              <div
                key={conv.id}
                className={`rounded-2xl border p-3.5 flex items-center gap-2 ${
                  conv.id === activeId ? "bg-[#171717] text-white border-[#171717]" : "bg-white border-[#E5E5E5]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectConversation(conv.id);
                    setViewMode("thread");
                  }}
                  className="flex-1 min-w-0 text-left"
                >
                  <p className="text-[13.5px] font-bold truncate">{conv.title}</p>
                  <p className="text-[11px] truncate mt-0.5 text-[#A3A3A3]">
                    {conv.id in pending ? "Working on it…" : `${conv.messages.length} messages`}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => window.confirm(`Delete "${conv.title}"?`) && onDeleteConversation(conv.id)}
                  aria-label="Delete conversation"
                  className="w-8 h-8 rounded-full flex items-center justify-center opacity-70"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 skydive-scroll">
            {count === 0 && (
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-5 text-center space-y-2 flex flex-col items-center">
                <BrandLogo size="lg" surface="light" alt="Assistant logo" />
                <p className="text-[14px] font-semibold">What can I do for you?</p>
                <p className="text-[12px] text-[#A3A3A3]">
                  Try “search the web for WAEC 2027 dates” or “build a React to-do app”.
                </p>
              </div>
            )}
            {activeConv?.messages.map((msg) => <Bubble key={msg.id} msg={msg} onView={view} onReport={setReporting} />)}
            {busy && (
              <div className="inline-block rounded-2xl bg-white border border-[#E5E5E5] px-3.5 py-2.5 text-[13px] text-[#525252]">
                <ThinkingWords status={pending[activeId]} />
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={send} className="bg-[#FFFFFF] border-t border-[#E5E5E5] shrink-0">
            {problem && <p className="px-4 pt-2 text-[11.5px]">{problem}</p>}
            {attachments.length > 0 && (
              <div className="flex gap-2 overflow-x-auto px-3 pt-3">
                {attachments.map((a, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, x) => x !== i))}
                    aria-label={`Remove ${a.name}`}
                    className="shrink-0 flex items-center gap-1.5 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] p-1.5 text-[11.5px]"
                  >
                    {a.image ? <img src={a.image} alt="" className="w-10 h-10 rounded-lg object-cover" /> : <FileText className="w-4 h-4" />}
                    <span className="max-w-[110px] truncate">{a.name}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
            <div className="p-3 flex items-center gap-2">
              <label aria-label="Attach pictures or files" className="w-9 h-9 rounded-full bg-[#F5F5F5] flex items-center justify-center shrink-0">
                <Paperclip className="w-4 h-4" />
                <input
                  type="file"
                  multiple
                  hidden
                  onChange={(e) => {
                    void attach(Array.from(e.target.files ?? []));
                    e.target.value = "";
                  }}
                />
              </label>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask anything..."
                className="flex-1 min-w-0 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] px-4 py-2 text-[13.5px] focus:outline-none focus:border-[#171717]"
              />
              {busy ? (
                <button type="button" onClick={() => onStop(activeId)} aria-label="Stop" className="w-9 h-9 rounded-full bg-[#171717] text-white flex items-center justify-center shrink-0">
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draft.trim() && !attachments.length}
                  aria-label="Send message"
                  className="w-9 h-9 rounded-full bg-[#171717] text-white flex items-center justify-center shrink-0 disabled:opacity-40"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>
        </>
      )}
      {viewing && (
        <ImageViewer
          id={viewing.id}
          onClose={() => setViewing(null)}
          onReport={viewing.msg.role === "assistant" ? () => { setReporting(viewing.msg); setViewing(null); } : undefined}
        />
      )}
      {reporting && (
        <ReportSheet
          content={[reporting.content, ...(reporting.toolsExecuted?.map((t) => t.summary) ?? [])].join("\n")}
          model={activeConv?.provider ?? ""}
          onClose={() => setReporting(null)}
          onDone={() => { onReported(activeId, reporting.id); setReporting(null); }}
        />
      )}
    </div>
  );
};
