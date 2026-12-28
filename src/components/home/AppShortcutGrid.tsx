import React from "react";
import {
  CheckSquare,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  MessageSquare,
  Phone,
} from "lucide-react";
import type { LauncherScreen } from "../../types/skydive";

interface AppShortcutGridProps {
  onNavigate: (screen: LauncherScreen) => void;
  compact?: boolean;
  counts: {
    notes: number;
    tasksPending: number;
    conversations: number;
    photos: number;
  };
}

export const AppShortcutGrid: React.FC<AppShortcutGridProps> = ({
  onNavigate,
  compact = false,
  counts,
}) => {
  const pad = compact ? "p-1" : "p-1.5 sm:p-2.5";

  return (
    <div className="w-full h-full min-h-0 grid grid-rows-2 gap-2 sm:gap-3">
      {/* Row 1: Gallery · Notes · Conversations */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 min-h-0">
        <button
          type="button"
          onClick={() => onNavigate("gallery")}
          aria-label={`Open Gallery (${counts.photos} items)`}
          className={`group h-full min-h-0 rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] ${pad} flex flex-col items-center justify-center gap-0.5 sm:gap-1 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all hover:border-[#171717] active:scale-[0.97]`}
        >
          <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5 text-[#171717] stroke-[1.75] shrink-0" />
          <span className="text-[11px] sm:text-[12px] md:text-[13px] font-semibold text-[#171717] tracking-tight whitespace-nowrap">
            Gallery
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("notes")}
          aria-label={`Open Notes (${counts.notes} notes)`}
          className={`group h-full min-h-0 rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] ${pad} flex flex-col items-center justify-center gap-0.5 sm:gap-1 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all hover:border-[#171717] active:scale-[0.97]`}
        >
          <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-[#171717] stroke-[1.75] shrink-0" />
          <span className="text-[11px] sm:text-[12px] md:text-[13px] font-semibold text-[#171717] tracking-tight text-center leading-tight line-clamp-2 max-w-full">
            Notes
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("conversations")}
          aria-label={`Open Conversations (${counts.conversations} threads)`}
          className={`group h-full min-h-0 rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] ${pad} flex flex-col items-center justify-center gap-0.5 sm:gap-1 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all hover:border-[#171717] active:scale-[0.97]`}
        >
          <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[#171717] stroke-[1.75] shrink-0" />
          <span className="text-[10.5px] sm:text-[12px] md:text-[13px] font-semibold text-[#171717] tracking-tight text-center leading-tight line-clamp-2 max-w-full">
            Conversations
          </span>
        </button>
      </div>

      {/* Row 2: Tasks (1 col) + Call / Message combined card (2 cols) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 min-h-0">
        <button
          type="button"
          onClick={() => onNavigate("tasks")}
          aria-label={`Open Tasks (${counts.tasksPending} pending)`}
          className={`group h-full min-h-0 rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] ${pad} flex flex-col items-center justify-center gap-0.5 sm:gap-1 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all hover:border-[#171717] active:scale-[0.97]`}
        >
          <CheckSquare className="w-4 h-4 sm:w-5 sm:h-5 text-[#171717] stroke-[1.75] shrink-0" />
          <span className="text-[10.5px] sm:text-[12px] md:text-[13px] font-semibold text-[#171717] tracking-tight whitespace-nowrap">
            Tasks
          </span>
        </button>

        <div className="col-span-2 h-full min-h-0 rounded-2xl bg-[#171717] border border-[#262626] shadow-[0_4px_14px_rgba(0,0,0,0.16)] flex items-stretch overflow-hidden">
          <button
            type="button"
            onClick={() => onNavigate("call")}
            aria-label="Open Call"
            className={`flex-1 ${pad} flex flex-col items-center justify-center gap-0.5 sm:gap-1 text-[#FFFFFF] transition-colors hover:bg-[#262626] active:bg-[#000000]`}
          >
            <Phone className="w-4 h-4 sm:w-5 sm:h-5 text-[#FFFFFF] stroke-[1.75] shrink-0" />
            <span className="text-[11px] sm:text-[12px] md:text-[13px] font-semibold tracking-tight text-center leading-tight line-clamp-2 max-w-full">
              Call
            </span>
          </button>

          <div aria-hidden="true" className="w-px bg-[#262626] my-2" />

          <button
            type="button"
            onClick={() => onNavigate("message")}
            aria-label="Open Message"
            className={`flex-1 ${pad} flex flex-col items-center justify-center gap-0.5 sm:gap-1 text-[#FFFFFF] transition-colors hover:bg-[#262626] active:bg-[#000000]`}
          >
            <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5 text-[#FFFFFF] stroke-[1.75] shrink-0" />
            <span className="text-[10.5px] sm:text-[12px] md:text-[13px] font-semibold tracking-tight whitespace-nowrap">
              Message
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
