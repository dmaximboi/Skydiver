import React, { useRef, useState } from "react";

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
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startRef = useRef<{
    x: number;
    y: number;
    time: number;
    locked: "none" | "horizontal" | "vertical";
    pointerId: number;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest("input, textarea, select, [data-no-swipe='true']")
    ) {
      return;
    }

    startRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      locked: "none",
      pointerId: e.pointerId,
    };
    suppressNextClickRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = startRef.current;
    if (!st || st.pointerId !== e.pointerId) return;

    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;

    if (st.locked === "vertical") return;

    if (st.locked === "none") {
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.1) {
        st.locked = "vertical";
        return;
      }
      if (Math.abs(dx) > 14) {
        st.locked = "horizontal";
        setIsDragging(true);
        suppressNextClickRef.current = true;
      } else {
        return;
      }
    }

    // Dampen rubber-band past edges
    const atLeftEdge = pageIndex === 0 && dx > 0;
    const atRightEdge = pageIndex === 2 && dx < 0;
    const damped = atLeftEdge || atRightEdge ? dx * 0.25 : dx;
    setDragOffset(damped);
  };

  const finishSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = startRef.current;
    if (!st || st.pointerId !== e.pointerId) return;

    const dx = e.clientX - st.x;
    const dt = Math.max(1, Date.now() - st.time);
    const velocity = Math.abs(dx) / dt;

    if (st.locked === "horizontal") {
      const triggered = Math.abs(dx) > 48 || (velocity > 0.35 && Math.abs(dx) > 22);
      if (triggered) {
        if (dx < 0 && pageIndex < PAGES.length - 1) {
          onChangePage(PAGES[pageIndex + 1].id);
        } else if (dx > 0 && pageIndex > 0) {
          onChangePage(PAGES[pageIndex - 1].id);
        }
      }
      setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);
    }

    startRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressNextClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextClickRef.current = false;
    }
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishSwipe}
      onPointerCancel={finishSwipe}
      onClickCapture={handleClickCapture}
      style={{ touchAction: "pan-y" }}
      className="relative w-full h-full overflow-hidden flex flex-col select-none"
    >
      {/* 3-Panel Horizontal Carousel: [Discovery | Home | All Apps] */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <div
          style={{
            transform: `translate3d(calc(-${pageIndex * (100 / 3)}% + ${dragOffset}px), 0, 0)`,
          }}
          className={`flex w-[300%] h-full ${
            isDragging ? "" : "transition-transform duration-300 ease-out"
          }`}
        >
          <section
            aria-label="Discovery Page"
            className="w-1/3 h-full min-h-0 shrink-0 overflow-hidden"
          >
            {discoveryNode}
          </section>

          <section
            aria-label="Home Page"
            className="w-1/3 h-full min-h-0 shrink-0 overflow-hidden"
          >
            {homeNode}
          </section>

          <section
            aria-label="All Apps Page"
            className="w-1/3 h-full min-h-0 shrink-0 overflow-hidden"
          >
            {appsNode}
          </section>
        </div>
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
