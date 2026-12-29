import React, { useMemo, useState } from "react";
import { appIcon } from "../AppIcon";
import {
  CalendarDays,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Languages,
  Mail,
  MapPin,
  MoreHorizontal,
  Newspaper,
  Play,
  PlaySquare,
  StickyNote,
  Video,
  X,
} from "lucide-react";
import type { GoogleShortcutId } from "../../types/skydive";
import {
  getDeviceGoogleApps,
  launchNativeOrWeb,
  type GoogleAppEntry,
} from "../../services/nativeBridge";

interface GoogleWidgetProps {
  onOpenShortcut: (id: GoogleShortcutId) => void;
  horizontalStrip?: boolean;
}

function getGoogleIcon(id: string) {
  switch (id) {
    case "gmail":
      return Mail;
    case "calendar":
      return CalendarDays;
    case "location":
      return MapPin;
    case "playstore":
      return Play;
    case "chrome":
      return Globe;
    case "youtube":
      return PlaySquare;
    case "drive":
      return HardDrive;
    case "docs":
      return FileText;
    case "sheets":
      return FileSpreadsheet;
    case "photos":
      return ImageIcon;
    case "meet":
      return Video;
    case "keep":
      return StickyNote;
    case "translate":
      return Languages;
    case "news":
      return Newspaper;
    default:
      return Globe;
  }
}

export const GoogleWidget: React.FC<GoogleWidgetProps> = ({
  onOpenShortcut,
  horizontalStrip = false,
}) => {
  const [showMore, setShowMore] = useState(false);

  const googleApps = useMemo(() => getDeviceGoogleApps(), []);
  const primaryApps = googleApps.slice(0, 4);
  const hasMore = googleApps.length > 4;

  const handleOpenApp = (app: GoogleAppEntry) => {
    if (
      app.id === "gmail" ||
      app.id === "calendar" ||
      app.id === "location" ||
      app.id === "playstore"
    ) {
      onOpenShortcut(app.id);
      return;
    }
    launchNativeOrWeb(app.packageName, app.url);
    setShowMore(false);
  };

  const moreSheet = showMore && (
    <div
      className="fixed inset-0 z-50 bg-[#000000]/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3"
      onClick={() => setShowMore(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] rounded-3xl bg-[#FFFFFF] text-[#171717] border border-[#E5E5E5] overflow-hidden shadow-2xl max-h-[80dvh] flex flex-col"
      >
        <div className="px-4 py-3 border-b border-[#E5E5E5] flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-[15px] font-bold tracking-tight">Google Apps</h2>
            <p className="text-[11px] text-[#A3A3A3] font-mono-tabular">
              {googleApps.length} installed &amp; web apps
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMore(false)}
            aria-label="Close Google Apps"
            className="w-8 h-8 rounded-full bg-[#F5F5F5] flex items-center justify-center text-[#171717] hover:bg-[#E5E5E5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 overflow-y-auto skydive-scroll">
          <div className="grid grid-cols-4 gap-x-1 gap-y-3">
            {googleApps.map((app) => {
              const Icon = appIcon(app.packageName, getGoogleIcon(app.id));
              return (
                <button
                  key={app.packageName}
                  type="button"
                  onClick={() => handleOpenApp(app)}
                  title={`${app.label} (${app.packageName})`}
                  className="group flex flex-col items-center justify-start gap-1.5 px-1 py-1.5 rounded-xl hover:bg-[#F5F5F5] active:scale-[0.95] transition-all text-center min-w-0"
                >
                  <span className="w-11 h-11 rounded-[14px] bg-[#F5F5F5] group-hover:bg-[#E5E5E5] flex items-center justify-center text-[#171717] shrink-0">
                    <Icon className="w-5 h-5 stroke-[1.75]" />
                  </span>
                  <span className="text-[11px] font-medium text-[#171717] leading-tight line-clamp-2 w-full">
                    {app.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-4 py-2.5 border-t border-[#E5E5E5] bg-[#F5F5F5] flex items-center justify-between text-[11px] text-[#737373] shrink-0">
          <span>Launches native package inside APK</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </div>
      </div>
    </div>
  );

  if (horizontalStrip) {
    return (
      <>
        <div className="rounded-2xl bg-[#F5F5F5] border border-[#E5E5E5] p-1.5 flex items-center gap-1 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
          <div className="flex-1 grid grid-cols-4 gap-1 min-w-0">
            {primaryApps.map((app) => {
              const Icon = appIcon(app.packageName, getGoogleIcon(app.id));
              return (
                <button
                  key={app.packageName}
                  type="button"
                  onClick={() => handleOpenApp(app)}
                  aria-label={`Open ${app.label}`}
                  className="rounded-xl bg-[#FFFFFF] border border-[#E5E5E5] py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 hover:border-[#171717] active:scale-95 transition-all"
                >
                  <Icon className="w-3.5 h-3.5 text-[#171717] stroke-[1.9]" />
                  <span className="text-[9px] font-semibold text-[#171717] truncate max-w-full">
                    {app.label}
                  </span>
                </button>
              );
            })}
          </div>
          {hasMore && (
            <button
              type="button"
              onClick={() => setShowMore(true)}
              aria-label="More Google apps"
              className="rounded-xl bg-[#171717] text-[#FFFFFF] px-2 py-2 flex flex-col items-center justify-center gap-0.5 shrink-0 active:scale-95 transition-all"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
              <span className="text-[8.5px] font-semibold">More</span>
            </button>
          )}
        </div>
        {moreSheet}
      </>
    );
  }

  return (
    <>
      <div className="rounded-[20px] sm:rounded-[24px] bg-[#F5F5F5] border border-[#E5E5E5] p-1.5 sm:p-2.5 flex flex-col justify-between shadow-[0_2px_8px_rgba(0,0,0,0.04)] h-full min-h-0">
        <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-2 gap-1.5 sm:gap-2">
          {primaryApps.map((app) => {
            const Icon = appIcon(app.packageName, getGoogleIcon(app.id));
            return (
              <button
                key={app.packageName}
                type="button"
                onClick={() => handleOpenApp(app)}
                aria-label={`Open ${app.label}`}
                className="h-full min-h-0 rounded-xl bg-[#FFFFFF] border border-[#E5E5E5] p-1 flex flex-col items-center justify-center gap-0.5 sm:gap-1 transition-all hover:border-[#171717] active:scale-95"
              >
                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center shrink-0">
                  <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#171717] stroke-[1.9]" />
                </div>
                <span className="text-[9.5px] sm:text-[11px] font-semibold text-[#171717] tracking-tight whitespace-nowrap truncate max-w-full">
                  {app.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="pt-1.5 flex items-center justify-between px-1 shrink-0 gap-1">
          <span className="text-[11.5px] sm:text-[13px] font-bold tracking-tight text-[#171717]">
            Google
          </span>
          {hasMore && (
            <button
              type="button"
              onClick={() => setShowMore(true)}
              aria-label="More Google apps"
              className="inline-flex items-center gap-0.5 text-[10.5px] sm:text-[11px] font-semibold text-[#525252] hover:text-[#000000] transition-colors"
            >
              <span>More ({googleApps.length - 4})</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
      {moreSheet}
    </>
  );
};
