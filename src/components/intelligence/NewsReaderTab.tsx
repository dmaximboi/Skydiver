import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ExternalLink,
  Newspaper,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import type { NewsArticle } from "../../types/skydive";
import { summarizeNewsOrText } from "../../services/aiService";
import { apiUrl } from "../../services/apiUrl";

interface NewsReaderTabProps {
  initialCategory?: string;
}

const FEED_FILTERS = [
  { id: "all", label: "All Feeds" },
  { id: "bbc-world", label: "BBC World" },
  { id: "npr-news", label: "NPR News" },
  { id: "ars-tech", label: "Ars Technica" },
  { id: "hn-front", label: "Hacker News" },
];

export const NewsReaderTab: React.FC<NewsReaderTabProps> = ({
  initialCategory,
}) => {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedFilter, setFeedFilter] = useState("all");
  const [query, setQuery] = useState(initialCategory || "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [aiSummaries, setAiSummaries] = useState<Record<string, string>>({});
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState("");

  const loadNews = useCallback(async (feed: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl(`/api/news?feed=${encodeURIComponent(feed)}`));
      const data = (await res.json()) as {
        articles?: NewsArticle[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Unable to fetch RSS feeds.");
      }
      setArticles(data.articles || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load news.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNews(feedFilter);
  }, [feedFilter, loadNews]);

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.source.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }, [articles, query]);

  const handleSummarize = async (article: NewsArticle, question?: string) => {
    setAiLoadingId(article.id);
    setSelectedId(article.id);
    try {
      const reply = await summarizeNewsOrText({
        title: article.title,
        text: `Source: ${article.source}\nPublished: ${article.publishedAt}\nSummary: ${article.summary}`,
        question,
      });
      setAiSummaries((prev) => ({ ...prev, [article.id]: reply }));
    } catch (err) {
      setAiSummaries((prev) => ({
        ...prev,
        [article.id]:
          err instanceof Error ? err.message : "Could not summarize article.",
      }));
    } finally {
      setAiLoadingId(null);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 bg-[#FFFFFF] border-b border-[#E5E5E5] space-y-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-1.5">
            <Search className="w-3.5 h-3.5 text-[#A3A3A3]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search headlines, topics, sources..."
              className="flex-1 bg-transparent text-[12.5px] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => loadNews(feedFilter)}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[11.5px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {FEED_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFeedFilter(f.id)}
              className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold whitespace-nowrap shrink-0 ${
                feedFilter === f.id
                  ? "bg-[#171717] text-[#FFFFFF]"
                  : "bg-[#F5F5F5] text-[#262626] hover:bg-[#E5E5E5]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5 skydive-scroll">
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-4 space-y-2 animate-pulse"
              >
                <div className="h-4 w-3/4 bg-[#E5E5E5] rounded" />
                <div className="h-3 w-full bg-[#F5F5F5] rounded" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-5 text-center space-y-2">
            <Newspaper className="w-7 h-7 text-[#A3A3A3] mx-auto" />
            <p className="text-[13.5px] font-bold">Live RSS Feeds Unavailable</p>
            <p className="text-[12px] text-[#A3A3A3]">{error}</p>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-5 text-center text-[12.5px] text-[#A3A3A3]">
            No articles match your filter.
          </div>
        ) : (
          filteredArticles.map((art) => {
            const isExpanded = selectedId === art.id;
            const aiReply = aiSummaries[art.id];

            return (
              <article
                key={art.id}
                className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#A3A3A3]">
                  <span className="font-semibold text-[#262626]">
                    {art.source} · {art.category}
                  </span>
                  <span className="font-mono-tabular shrink-0">
                    {art.publishedAt}
                  </span>
                </div>

                <h3 className="text-[14px] font-bold text-[#171717] leading-snug">
                  {art.title}
                </h3>

                <p className="text-[12.5px] text-[#262626] leading-relaxed">
                  {art.summary}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={aiLoadingId === art.id}
                    onClick={() => handleSummarize(art)}
                    className="px-2.5 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {aiLoadingId === art.id ? "Summarizing..." : "AI Summary"}
                    </span>
                  </button>

                  {art.url && (
                    <a
                      href={art.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] text-[11px] font-semibold text-[#171717] flex items-center gap-1 hover:border-[#171717]"
                    >
                      <span>Original Article</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {isExpanded && aiReply && (
                  <div className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] p-3 space-y-2 mt-1">
                    <p className="text-[12px] text-[#171717] whitespace-pre-wrap leading-relaxed">
                      {aiReply}
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!questionText.trim()) return;
                        handleSummarize(art, questionText.trim());
                        setQuestionText("");
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={questionText}
                        onChange={(e) => setQuestionText(e.target.value)}
                        placeholder="Ask a follow-up question..."
                        className="flex-1 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] px-2.5 py-1 text-[11.5px] focus:outline-none focus:border-[#171717]"
                      />
                      <button
                        type="submit"
                        disabled={!questionText.trim() || aiLoadingId === art.id}
                        className="px-2.5 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold disabled:opacity-40"
                      >
                        Ask
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
