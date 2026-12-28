import React from "react";
import { Mic, MicOff, ScanLine } from "lucide-react";

interface GoogleSearchBarProps {
  query: string;
  onChange: (value: string) => void;
  onSubmit: (query: string) => void;
  onToggleVoiceSearch: () => void;
  onOpenLens: () => void;
  isListening: boolean;
}

export const GoogleSearchBar: React.FC<GoogleSearchBarProps> = ({
  query,
  onChange,
  onSubmit,
  onToggleVoiceSearch,
  onOpenLens,
  isListening,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onSubmit(query.trim());
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#FFFFFF] border border-[#E5E5E5] px-3 py-0.5 sm:py-1 shadow-[0_2px_10px_rgba(0,0,0,0.06)] focus-within:border-[#171717]"
    >
      <button
        type="submit"
        aria-label="Search Google"
        className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#171717] text-[#FFFFFF] flex items-center justify-center font-bold text-[12px] sm:text-[13px] shrink-0"
      >
        G
      </button>

      <input
        type="text"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Google search..."
        aria-label="Google search"
        className="flex-1 min-w-0 bg-transparent text-[12.5px] sm:text-[13.5px] text-[#171717] placeholder:text-[#A3A3A3] focus:outline-none py-1.5"
      />

      <button
        type="button"
        onClick={onToggleVoiceSearch}
        aria-label={isListening ? "Stop voice search" : "Voice search"}
        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shrink-0 ${
          isListening
            ? "bg-[#171717] text-[#FFFFFF]"
            : "text-[#262626] hover:bg-[#F5F5F5]"
        }`}
      >
        {isListening ? <MicOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Mic className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
      </button>

      <button
        type="button"
        onClick={onOpenLens}
        aria-label="Open visual search lens"
        title="Lens / Camera"
        className="w-8 h-8 rounded-full flex items-center justify-center text-[#262626] hover:bg-[#F5F5F5] transition-colors shrink-0"
      >
        <ScanLine className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      </button>
    </form>
  );
};
