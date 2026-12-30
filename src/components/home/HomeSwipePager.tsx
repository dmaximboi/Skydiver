import React from "react";
import { SnapPager } from "./SnapPager";

export type HomePageId = "discovery" | "home" | "apps";

interface HomeSwipePagerProps {
  activePage: HomePageId;
  onChangePage: (next: HomePageId) => void;
  discoveryNode: React.ReactNode;
  homeNode: React.ReactNode;
  appsNode: React.ReactNode;
  onDarkIndicator?: boolean;
}

const PAGES: Array<{ id: HomePageId; label: string }> = [
  { id: "discovery", label: "Discover" },
  { id: "home", label: "Home" },
  { id: "apps", label: "All Apps" },
];

export const HomeSwipePager: React.FC<HomeSwipePagerProps> = ({
  activePage,
  onChangePage,
  discoveryNode,
  homeNode,
  appsNode,
  onDarkIndicator = false,
}) => {
  const pageIndex = PAGES.findIndex((p) => p.id === activePage);
  return (
    <div className="relative w-full h-full overflow-hidden flex flex-col select-none">
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <SnapPager
          index={pageIndex}
          onIndex={(i) => onChangePage(PAGES[i].id)}
          pages={[
            { label: "Discovery Page", node: discoveryNode },
            { label: "Home Page", node: homeNode },
            { label: "All Apps Page", node: appsNode },
          ]}
        />
      </div>

      {/* Slim Monochrome Page Indicator Strip */}
      <nav
        aria-label="Launcher Pages"
        className={`relative z-20 h-[24px] px-4 flex items-center justify-center gap-4 shrink-0 border-t ${
          activePage === "home"
            ? onDarkIndicator
              ? "bg-[#171717]/95 border-[#262626] text-[#FFFFFF]"
              : "bg-[#F5F5F5]/95 border-[#E5E5E5] text-[#171717]"
            : "bg-[#FFFFFF] border-[#E5E5E5] text-[#171717]"
        }`}
      >
        {PAGES.map((p) => {
          const active = activePage === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onChangePage(p.id)}
              className={`flex items-center gap-1.5 text-[10.5px] font-semibold transition-opacity ${
                active ? "opacity-100" : "opacity-45 hover:opacity-80"
              }`}
            >
              <span
                className={`inline-block rounded-full transition-all ${
                  active ? "w-3.5 h-1.5" : "w-1.5 h-1.5"
                } ${
                  activePage === "home" && onDarkIndicator
                    ? "bg-[#FFFFFF]"
                    : "bg-[#171717]"
                }`}
              />
              <span>{p.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
