import React, { useState } from "react";
import { ExternalLink, Loader2, PenLine, Sparkles } from "lucide-react";
import type { NewsArticle } from "../../types/skydive";
import { summarizeNewsOrText } from "../../services/aiService";
import { timeAgo } from "../../services/newsCore";

interface NewsCardProps {
  item: NewsArticle;
  onDraft?: (item: NewsArticle) => void;
}

export const NewsCard = React.memo(function NewsCard({ item, onDraft }: NewsCardProps) {
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const [brokenImage, setBrokenImage] = useState(false);

  const summarize = async () => {
    setBusy(true);
    try {
      setSummary(await summarizeNewsOrText({ title: item.title, text: `${item.title}\n\n${item.summary}` }));
    } catch (err) {
      setSummary(err instanceof Error ? err.message : "Could not summarize this story.");
    } finally {
      setBusy(false);
    }
  };

  const button =
    "px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border";

  return (
    <article className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] overflow-hidden text-[#171717]">
      {item.image && !brokenImage && (
        <img
          src={item.image}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setBrokenImage(true)}
          className="w-full h-40 object-cover bg-[#E5E5E5]"
        />
      )}
      <div className="p-4 space-y-2">
        <p className="text-[10.5px] text-[#A3A3A3]">
          <span className="font-semibold text-[#525252]">{item.category}</span>
          {item.time ? ` · ${timeAgo(item.time)}` : ""}
        </p>
        <h3 className="text-[15px] font-bold leading-snug">{item.title}</h3>
        {item.summary && <p className="text-[12.5px] text-[#404040] leading-relaxed">{item.summary}</p>}
        {summary && (
          <div className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] p-3 text-[12px] leading-relaxed whitespace-pre-wrap">
            {summary}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" disabled={busy} onClick={summarize} className={`${button} bg-[#171717] border-[#171717] text-[#FFFFFF] disabled:opacity-50`}>
            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
            <span>Summarize</span>
          </button>
          {onDraft && (
            <button type="button" onClick={() => onDraft(item)} className={`${button} bg-[#F5F5F5] border-[#E5E5E5]`}>
              <PenLine className="w-3 h-3" />
              <span>Draft article</span>
            </button>
          )}
          {item.url && (
            <a href={item.url} target="_blank" rel="noopener noreferrer" className={`${button} bg-[#F5F5F5] border-[#E5E5E5]`}>
              <span>Full story</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
});
