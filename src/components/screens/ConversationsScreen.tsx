import React, { useMemo, useState } from "react";
import { ArrowLeft, ArrowUp, Plus, Search, Trash2, Wrench } from "lucide-react";
import type { AIProviderId, SkyDiveConversation } from "../../types/skydive";
import { BrandLogo } from "../common/BrandLogo";

interface ConversationsScreenProps {
  conversations: SkyDiveConversation[];
  activeId: string;
  activeProvider: AIProviderId;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onSwitchProvider: (provider: AIProviderId) => void;
  onSendMessage: (conversationId: string, text: string) => void;
  isBusy: boolean;
  onBack: () => void;
}

export const ConversationsScreen: React.FC<ConversationsScreenProps> = ({
  conversations,
  activeId,
  activeProvider,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onSwitchProvider,
  onSendMessage,
  isBusy,
  onBack,
}) => {
  const [viewMode, setViewMode] = useState<"thread" | "list">("thread");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");

  const activeConv =
    conversations.find((c) => c.id === activeId) || conversations[0] || null;

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !activeConv || isBusy) return;
    const text = draft.trim();
    setDraft("");
    onSendMessage(activeConv.id, text);
  };

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717]">
      <header className="flex items-center justify-between px-4 py-3 bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
        <button
          type="button"
          onClick={viewMode === "list" && activeConv ? () => setViewMode("thread") : onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#F5F5F5]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setViewMode((v) => (v === "thread" ? "list" : "thread"))}
          className="text-center min-w-0 px-2"
        >
          <h1 className="text-[15px] font-bold tracking-tight truncate">
            {viewMode === "list"
              ? "Conversations"
              : activeConv?.title || "New Conversation"}
          </h1>
          <p className="text-[10.5px] text-[#A3A3A3]">
            {viewMode === "list"
              ? `${conversations.length} local threads`
              : "Tap to switch thread · local history"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            onNewConversation();
            setViewMode("thread");
          }}
          aria-label="Start new conversation"
          className="w-10 h-10 rounded-full bg-[#171717] text-[#FFFFFF] flex items-center justify-center hover:bg-[#000000]"
        >
          <Plus className="w-4 h-4" />
        </button>
      </header>

      {/* Provider Switcher Strip */}
      <div className="px-4 py-2 bg-[#FFFFFF] border-b border-[#E5E5E5] flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] font-medium text-[#A3A3A3]">Provider</span>
        <div className="flex items-center gap-1">
          {(["gemini", "claude", "openai", "deepseek"] as AIProviderId[]).map(
            (p) => (
              <button
                key={p}
                type="button"
                onClick={() => onSwitchProvider(p)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                  activeProvider === p
                    ? "bg-[#171717] text-[#FFFFFF]"
                    : "bg-[#F5F5F5] text-[#262626] hover:bg-[#E5E5E5]"
                }`}
              >
                {p}
              </button>
            )
          )}
        </div>
      </div>

      {viewMode === "list" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-4 pb-2 shrink-0">
            <div className="flex items-center gap-2 rounded-full bg-[#FFFFFF] border border-[#E5E5E5] px-3.5 py-2">
              <Search className="w-4 h-4 text-[#A3A3A3]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SkyDive conversations..."
                className="flex-1 bg-transparent text-[13px] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-2 skydive-scroll">
            {filteredList.map((conv) => (
              <div
                key={conv.id}
                className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 ${
                  conv.id === activeConv?.id
                    ? "bg-[#171717] text-[#FFFFFF] border-[#171717]"
                    : "bg-[#FFFFFF] text-[#171717] border-[#E5E5E5]"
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
                  <p
                    className={`text-[11px] truncate mt-0.5 ${
                      conv.id === activeConv?.id ? "text-[#A3A3A3]" : "text-[#A3A3A3]"
                    }`}
                  >
                    {conv.messages.length} messages · {conv.updatedAt}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteConversation(conv.id)}
                  aria-label="Delete conversation"
                  className="w-8 h-8 rounded-full flex items-center justify-center opacity-70 hover:opacity-100"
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
            {!activeConv || activeConv.messages.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-5 text-center space-y-2 flex flex-col items-center">
                <BrandLogo size="lg" surface="light" alt="Assistant logo" />
                <p className="text-[14px] font-semibold">Assistant Ready</p>
                <p className="text-[12px] text-[#A3A3A3]">
                  Try natural requests like “Create a note containing rice 60kg, beans 40kg, and yam 30kg, then play yesterday&apos;s music.”
                </p>
              </div>
            ) : (
              activeConv.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                      msg.role === "user"
                        ? "bg-[#171717] text-[#FFFFFF]"
                        : "bg-[#FFFFFF] text-[#171717] border border-[#E5E5E5]"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    {msg.toolsExecuted && msg.toolsExecuted.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-[#E5E5E5] space-y-1">
                        {msg.toolsExecuted.map((tool, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-1.5 text-[11px] text-[#262626]"
                          >
                            <Wrench className="w-3 h-3 shrink-0" />
                            <span className="font-mono-tabular truncate">
                              {tool.summary}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] text-[#A3A3A3] mt-1 px-1">
                    {msg.timestamp}
                  </span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-3 bg-[#FFFFFF] border-t border-[#E5E5E5] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask anything..."
              className="flex-1 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] px-4 py-2 text-[13px] focus:outline-none focus:border-[#171717]"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isBusy}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-[#171717] text-[#FFFFFF] flex items-center justify-center disabled:opacity-40"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
};
