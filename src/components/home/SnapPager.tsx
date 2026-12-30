import React, { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Pages that follow the finger using the browser's own scrolling, so swiping stays smooth
 * even when the app is busy, and vertical lists inside keep working.
 */
export const SnapPager: React.FC<{
  index: number;
  onIndex: (index: number) => void;
  pages: Array<{ label: string; node: React.ReactNode }>;
}> = ({ index, onIndex, pages }) => {
  const ref = useRef<HTMLDivElement>(null);
  const indexRef = useRef(index);
  const timer = useRef(0);
  const mounted = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current!;
    indexRef.current = index;
    const left = index * el.clientWidth;
    if (Math.abs(el.scrollLeft - left) > 2) el.scrollTo({ left, behavior: mounted.current ? "smooth" : "auto" });
    mounted.current = true;
  }, [index]);

  useEffect(() => {
    const el = ref.current!;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      el.scrollLeft = indexRef.current * width;
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer.current);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="skydive-pager flex w-full h-full overflow-x-auto overflow-y-hidden"
      onScroll={() => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          const el = ref.current;
          if (!el?.clientWidth) return;
          const next = Math.round(el.scrollLeft / el.clientWidth);
          if (next !== indexRef.current) {
            indexRef.current = next;
            onIndex(next);
          }
        }, 90);
      }}
    >
      {pages.map((page) => (
        <section key={page.label} aria-label={page.label} className="w-full h-full shrink-0 min-h-0 overflow-hidden">
          {page.node}
        </section>
      ))}
    </div>
  );
};
