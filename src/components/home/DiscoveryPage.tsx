import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  Code2,
  ExternalLink,
  Loader2,
  Newspaper,
  RefreshCw,
  Sparkles,
  Sun,
} from "lucide-react";
import type {
  LauncherScreen,
  NewsArticle,
  SkyDiveArtifact,
  SkyDiveNotificationItem,
  WeatherData,
} from "../../types/skydive";
import { summarizeNewsOrText } from "../../services/aiService";
import { BrandLogo } from "../common/BrandLogo";
import { apiUrl } from "../../services/apiUrl";

interface DiscoveryPageProps {
  isActive: boolean;
  userName: string;
  weather: WeatherData | null;
  tempUnit: "C" | "F";
  pendingTasksCount: number;
  notifications: SkyDiveNotificationItem[];
  artifacts: SkyDiveArtifact[];
  onGoHome: () => void;
  onNavigate: (screen: LauncherScreen) => void;
  onOpenArtifact: (artifactId: string) => void;
  onRunAiPrompt: (prompt: string) => void;
  onOpenWeatherModal: () => void;
  isAiBusy: boolean;
}

const DISCOVER_PROMPTS = [
  "Summarize my pending tasks and recent notifications.",
  "Create a clean monochrome daily briefing note.",
  "Build a responsive portfolio starter in Artifact Studio.",
];

export const DiscoveryPage: React.FC<DiscoveryPageProps> = ({
  isActive,
  userName,
  weather,
  tempUnit,
  pendingTasksCount,
  notifications,
  artifacts,
  onGoHome,
  onNavigate,
  onOpenArtifact,
  onRunAiPrompt,
  onOpenWeatherModal,
  isAiBusy,
}) => {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [category, setCategory] = useState<"all" | "World" | "Tech">("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [summarizingId, setSummarizingId] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl("/api/news?feed=all"));
      const data = (await res.json()) as {
        articles?: NewsArticle[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Unable to fetch discovery feed.");
      }
      setArticles(data.articles || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load Discovery feed."
      );
    } finally {
      setLoading(false);
      setHasLoadedOnce(true);
    }
  }, []);

  useEffect(() => {
    if (isActive && !hasLoadedOnce && !loading) {
      loadFeed();
    }
  }, [hasLoadedOnce, isActive, loading, loadFeed]);

  const filtered =
    category === "all"
      ? articles
      : articles.filter((a) => a.category === category);

  const tempDisplay = weather
    ? tempUnit === "F"
      ? `${Math.round((weather.tempC * 9) / 5 + 32)}°F`
      : `${weather.tempC}°C`
    : null;

  const handleSummarize = async (item: NewsArticle) => {
    setSummarizingId(item.id);
    try {
      const summary = await summarizeNewsOrText({
        title: item.title,
        text: `${item.title}\nSource: ${item.source}\n\n${item.summary}`,
      });
      setSummaries((prev) => ({ ...prev, [item.id]: summary }));
    } catch (err) {
      setSummaries((prev) => ({
        ...prev,
        [item.id]:
          err instanceof Error ? err.message : "Could not summarize story.",
      }));
    } finally {
      setSummarizingId(null);
    }
  };

  return (
    <div className="flex flex-col w-full h-full bg-[#F5F5F5] text-[#171717] overflow-hidden">
      {/* Header */}
      <header className="px-4 sm:px-6 pt-3 pb-2.5 bg-[#FFFFFF] border-b border-[#E5E5E5] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size="md" surface="light" alt="Discoveries logo" />
          <div className="min-w-0">
            <h1 className="text-[16px] font-bold tracking-tight truncate">
              Discoveries
            </h1>
            <p className="text-[11px] text-[#A3A3A3] truncate">
              Briefing for {userName}
              {weather && tempDisplay
                ? ` · ${weather.locationLabel} ${tempDisplay} (${weather.condition})`
                : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={loadFeed}
            aria-label="Refresh discovery feed"
            className="w-8 h-8 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center hover:border-[#171717]"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="px-2.5 py-1.5 rounded-full bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Home</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Scrollable Feed Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-4 skydive-scroll">
        {/* Daily Snapshot Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={onOpenWeatherModal}
            className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-3.5 text-left hover:border-[#171717] transition-colors"
          >
            <div className="flex items-center justify-between text-[#A3A3A3] text-[11px]">
              <span>Weather</span>
              <Sun className="w-3.5 h-3.5 text-[#171717]" />
            </div>
            <p className="text-[15px] font-bold mt-1 font-mono-tabular">
              {tempDisplay ? `${tempDisplay} · ${weather?.condition}` : "Set City"}
            </p>
            <p className="text-[11px] text-[#A3A3A3] truncate mt-0.5">
              {weather?.locationLabel || "Tap to enable location weather"}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("tasks")}
            className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-3.5 text-left hover:border-[#171717] transition-colors"
          >
            <div className="flex items-center justify-between text-[#A3A3A3] text-[11px]">
              <span>Workspace Pulse</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#171717]" />
            </div>
            <p className="text-[15px] font-bold mt-1 font-mono-tabular">
              {pendingTasksCount} tasks · {notifications.length} alerts
            </p>
            <p className="text-[11px] text-[#A3A3A3] truncate mt-0.5">
              {notifications[0]
                ? `${notifications[0].app}: ${notifications[0].body}`
                : "All notifications cleared"}
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              artifacts[0]
                ? onOpenArtifact(artifacts[0].id)
                : onNavigate("artifactStudio")
            }
            className="rounded-2xl bg-[#171717] text-[#FFFFFF] border border-[#262626] p-3.5 text-left hover:bg-[#000000] transition-colors"
          >
            <div className="flex items-center justify-between text-[#A3A3A3] text-[11px]">
              <span>Artifact Studio</span>
              <Code2 className="w-3.5 h-3.5 text-[#FFFFFF]" />
            </div>
            <p className="text-[15px] font-bold mt-1 truncate">
              {artifacts[0]?.name || "Create File"}
            </p>
            <p className="text-[11px] text-[#A3A3A3] truncate mt-0.5">
              {artifacts.length} files in workspace
            </p>
          </button>
        </section>

        {/* Quick AI Discovery Prompts */}
        <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-3.5 space-y-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#171717]" />
            <h2 className="text-[12.5px] font-bold">Quick AI Discovery</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {DISCOVER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isAiBusy}
                onClick={() => onRunAiPrompt(prompt)}
                className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-left text-[11.5px] font-medium text-[#171717] hover:border-[#171717] transition-colors disabled:opacity-45"
              >
                {prompt}
              </button>
            ))}
          </div>
        </section>

        {/* Live Monochrome Stories */}
        <section className="space-y-2.5 pb-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Newspaper className="w-4 h-4 text-[#171717]" />
              <h2 className="text-[13.5px] font-bold">Live Feed</h2>
            </div>

            <div className="flex items-center gap-1 bg-[#FFFFFF] border border-[#E5E5E5] rounded-xl p-0.5">
              {(["all", "World", "Tech"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize ${
                    category === cat
                      ? "bg-[#171717] text-[#FFFFFF]"
                      : "text-[#262626]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loading && articles.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-8 flex flex-col items-center justify-center gap-2 text-[#A3A3A3]">
              <Loader2 className="w-5 h-5 animate-spin text-[#171717]" />
              <p className="text-[12px]">Loading monochrome discovery stories...</p>
            </div>
          ) : error && articles.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-5 text-center space-y-2">
              <p className="text-[12.5px] font-semibold">{error}</p>
              <button
                type="button"
                onClick={loadFeed}
                className="px-3.5 py-1.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[12px] font-semibold"
              >
                Retry Feed
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.slice(0, 14).map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#A3A3A3]">
                    <span className="font-semibold text-[#262626]">
                      {item.source} · {item.category}
                    </span>
                    <span className="font-mono-tabular shrink-0">
                      {item.publishedAt}
                    </span>
                  </div>

                  <h3 className="text-[14px] font-bold text-[#171717] leading-snug">
                    {item.title}
                  </h3>

                  <p className="text-[12px] text-[#525252] leading-relaxed">
                    {item.summary}
                  </p>

                  {summaries[item.id] && (
                    <div className="rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] p-3 text-[11.5px] text-[#171717] whitespace-pre-wrap">
                      {summaries[item.id]}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={summarizingId === item.id}
                      onClick={() => handleSummarize(item)}
                      className="px-2.5 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      {summarizingId === item.id && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      <span>Summarize</span>
                    </button>

                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] text-[#171717] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#171717]"
                      >
                        <span>Read Source</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
