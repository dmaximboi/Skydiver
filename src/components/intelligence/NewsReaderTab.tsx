import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import type { NewsArticle } from "../../types/skydive";
import { loadNews } from "../../services/news";
import { NewsCard } from "../common/NewsCard";

interface NewsReaderTabProps {
  initialCategory?: string;
}

export const NewsReaderTab: React.FC<NewsReaderTabProps> = ({ initialCategory }) => {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState(initialCategory || "");
  const [limit, setLimit] = useState(20);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      setArticles(await loadNews(force));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load news.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const q = query.trim().toLowerCase();
  const shown = articles.filter(
    (a) =>
      (category === "All" || a.category === category) &&
      (!q || `${a.title} ${a.summary} ${a.category}`.toLowerCase().includes(q))
  );
  const categories = ["All", ...new Set(articles.map((a) => a.category))];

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
              placeholder="Search headlines and topics..."
              className="flex-1 min-w-0 bg-transparent text-[12.5px] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => load(true)}
            disabled={loading}
            aria-label="Refresh news"
            className="w-8 h-8 rounded-full bg-[#171717] text-[#FFFFFF] flex items-center justify-center shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setCategory(c);
                setLimit(20);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold whitespace-nowrap shrink-0 ${
                category === c ? "bg-[#171717] text-[#FFFFFF]" : "bg-[#F5F5F5] text-[#262626]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 skydive-scroll">
        {loading && !articles.length ? (
          <p className="text-center text-[12.5px] text-[#A3A3A3] py-6">Loading news...</p>
        ) : error && !articles.length ? (
          <p className="text-center text-[12.5px] text-[#A3A3A3] py-6">{error}</p>
        ) : !shown.length ? (
          <p className="text-center text-[12.5px] text-[#A3A3A3] py-6">No stories match.</p>
        ) : (
          <>
            {shown.slice(0, limit).map((a) => (
              <NewsCard key={a.id} item={a} />
            ))}
            {shown.length > limit && (
              <button
                type="button"
                onClick={() => setLimit((n) => n + 20)}
                className="w-full py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E5E5] text-[12px] font-semibold"
              >
                Show more stories
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
