import React from "react";
import { Code2, ExternalLink, FolderSearch, Grid, Palette, Settings, X } from "lucide-react";
import type { LauncherScreen } from "../../types/skydive";
import { BrandLogo } from "../common/BrandLogo";

interface SkyDiveMenuProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (screen: LauncherScreen) => void;
  onOpenLanding?: () => void;
}

export const SkyDiveMenu: React.FC<SkyDiveMenuProps> = ({
  open,
  onClose,
  onNavigate,
  onOpenLanding,
}) => {
  if (!open) return null;

  const items: Array<{
    label: string;
    subtitle: string;
    screen: LauncherScreen;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      label: "Smart launcher",
      subtitle: "Focus mode, daily briefing & app folders",
      screen: "smart",
      Icon: Grid,
    },
    {
      label: "Artifact Studio",
      subtitle: "Monaco editor, DOCX/PDF/XLSX/PPTX & live HTML preview",
      screen: "artifactStudio",
      Icon: Code2,
    },
    {
      label: "Phone Intelligence",
      subtitle: "File explorer, awareness, storage & monochrome news",
      screen: "phoneIntelligence",
      Icon: FolderSearch,
    },
    {
      label: "Settings",
      subtitle: "Profile, AI providers, voice, permissions & about",
      screen: "settings",
      Icon: Settings,
    },
    {
      label: "Theme UI",
      subtitle: "Swap wallpapers, dot matrix & monochrome styles",
      screen: "themeUI",
      Icon: Palette,
    },
    {
      label: "App Drawer",
      subtitle: "All launcher apps & Google shortcuts",
      screen: "appDrawer",
      Icon: Grid,
    },
  ];

  return (
    <div
      className="absolute inset-0 z-50 bg-[#000000]/55 backdrop-blur-[2px] flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-[82%] max-w-[290px] h-full bg-[#171717] text-[#FFFFFF] border-l border-[#262626] flex flex-col justify-between p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-[#262626]">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo size="md" surface="dark" alt="Launcher logo" />
              <div className="min-w-0">
                <h2 className="text-[16px] font-bold tracking-tight text-[#FFFFFF]">
                  Menu
                </h2>
                <p className="text-[11px] text-[#A3A3A3]">
                  Launcher Controls
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="w-9 h-9 rounded-full bg-[#262626] flex items-center justify-center text-[#FFFFFF] hover:bg-[#FFFFFF] hover:text-[#171717] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="mt-3 divide-y divide-[#262626]">
            {items.map(({ label, subtitle, screen, Icon }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  onNavigate(screen);
                  onClose();
                }}
                className="w-full py-3.5 flex items-center gap-3 text-left group hover:bg-[#262626]/60 px-2 rounded-xl transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-[#262626] flex items-center justify-center shrink-0 group-hover:bg-[#FFFFFF] group-hover:text-[#171717] transition-colors">
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#FFFFFF] truncate">
                    {label}
                  </p>
                  <p className="text-[11px] text-[#A3A3A3] truncate">
                    {subtitle}
                  </p>
                </div>
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-3 border-t border-[#262626] space-y-2.5">
          {onOpenLanding && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLanding();
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-[#262626] hover:bg-[#FFFFFF] hover:text-[#171717] text-[12px] font-semibold text-[#FFFFFF] transition-colors flex items-center justify-between"
            >
              <span>Landing Showcase</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="text-[11px] text-[#A3A3A3]">
            SkyDive Monochrome AI Launcher
          </div>
        </div>
      </div>
    </div>
  );
};
