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
      className="w-full min-h-[56px] flex items-center gap-2 sm:gap-2.5 rounded-full bg-[#FFFFFF] border border-[#E5E5E5] px-3.5 sm:px-4 py-2 shadow-[0_3px_14px_rgba(0,0,0,0.07)] focus-within:border-[#171717]"
    >
      <button
        type="submit"
        aria-label="Search Google"
        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#FFFFFF] flex items-center justify-center font-extrabold text-[20px] shrink-0"
      >
        <span className="bg-clip-text text-transparent" style={{ backgroundImage: "conic-gradient(from -45deg, #4285F4, #34A853, #FBBC05, #EA4335, #4285F4)" }}>G</span>
      </button>

      <input
        type="text"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Google search..."
        aria-label="Google search"
        className="flex-1 min-w-0 bg-transparent text-[14px] sm:text-[15px] text-[#171717] placeholder:text-[#A3A3A3] focus:outline-none py-2.5"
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
