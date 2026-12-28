import React from "react";
import { ArrowUp, Mic, MicOff } from "lucide-react";
import { BrandLogo } from "../common/BrandLogo";

interface AIInputBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onToggleMic: () => void;
  isListening: boolean;
  isBusy: boolean;
}

export const AIInputBar: React.FC<AIInputBarProps> = ({
  value,
  onChange,
  onSubmit,
  onToggleMic,
  isListening,
  isBusy,
}) => {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() && !isBusy) {
        onSubmit();
      }
    }
  };

  return (
    <div className="w-full shrink-0">
      <div
        className={`flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#FFFFFF] border px-3 py-1 shadow-sm transition-colors ${
          isListening
            ? "border-[#000000] ring-1 ring-[#000000]"
            : "border-[#E5E5E5] focus-within:border-[#262626]"
        }`}
      >
        <BrandLogo size="xs" surface="light" alt="AI" />

        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask anything..."
          aria-label="Ask AI assistant"
          className="flex-1 min-w-0 bg-transparent text-[13px] sm:text-[14px] text-[#171717] placeholder:text-[#A3A3A3] focus:outline-none py-1.5"
        />

        <button
          type="button"
          onClick={onToggleMic}
          aria-label={isListening ? "Stop voice input" : "Start voice input"}
          title={isListening ? "Stop listening" : "Voice input"}
          className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-colors shrink-0 ${
            isListening
              ? "bg-[#171717] text-[#FFFFFF]"
              : "text-[#262626] hover:bg-[#F5F5F5]"
          }`}
        >
          {isListening ? (
            <MicOff className="w-4 h-4 stroke-[2]" />
          ) : (
            <Mic className="w-4 h-4 stroke-[1.8]" />
          )}
        </button>

        <button
          type="button"
          onClick={onSubmit}
          disabled={!value.trim() || isBusy}
          aria-label="Send message to assistant"
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#171717] text-[#FFFFFF] flex items-center justify-center shrink-0 transition-opacity hover:bg-[#000000] disabled:opacity-35 disabled:cursor-not-allowed"
        >
          <ArrowUp className="w-4 h-4 stroke-[2.2]" />
        </button>
      </div>
    </div>
  );
};
