import React from "react";
import type { SearchResult } from "../services/search";

export const SearchResults: React.FC<{ results: SearchResult[]; onPick?: () => void }> = ({ results, onPick }) => (
  <>
    {results.map((r) => (
      <button
        key={r.id}
        type="button"
        onClick={() => {
          onPick?.();
          r.open();
        }}
        className="w-full min-h-[44px] px-2 py-1 rounded-xl flex items-center gap-3 text-left active:bg-white/15"
      >
        <span className="w-14 shrink-0 text-[10px] uppercase tracking-wide text-[#A3A3A3]">{r.type}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] text-white">{r.title}</span>
          <span className="block truncate text-[11px] text-[#A3A3A3]">{r.subtitle}</span>
        </span>
      </button>
    ))}
  </>
);
