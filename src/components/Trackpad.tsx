import React, { useRef, useState } from "react";

const SPEED = 1.8;

function scrollFrom(x: number, y: number, dx: number, dy: number) {
  let node = document.elementFromPoint(x, y) as HTMLElement | null;
  while (node) {
    const style = getComputedStyle(node);
    const canY = node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(style.overflowY);
    const canX = node.scrollWidth > node.clientWidth + 1 && /auto|scroll/.test(style.overflowX);
    if (canY || canX) {
      node.scrollBy({ left: canX ? dx : 0, top: canY ? dy : 0, behavior: "instant" });
      return;
    }
    node = node.parentElement;
  }
}

/** A mouse pointer for the whole app: drag to move, tap to click, two fingers or the side strip to scroll. */
export const Trackpad: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [pos, setPos] = useState({ x: window.innerWidth / 2, y: window.innerHeight / 3 });
  const posRef = useRef(pos);
  const panelRef = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const tap = useRef({ time: 0, moved: 0, multi: false });

  const move = (dx: number, dy: number) => {
    const limit = window.innerHeight - (panelRef.current?.offsetHeight ?? 0) - 2;
    const next = {
      x: Math.max(2, Math.min(window.innerWidth - 2, posRef.current.x + dx * SPEED)),
      y: Math.max(2, Math.min(limit, posRef.current.y + dy * SPEED)),
    };
    posRef.current = next;
    setPos(next);
  };

  const click = () => {
    const hit = document.elementFromPoint(posRef.current.x, posRef.current.y) as HTMLElement | null;
    const target = hit?.closest<HTMLElement>("button,a,input,textarea,select,label,[role='button']") ?? hit;
    if (!target) return;
    if (target.matches("input,textarea")) target.focus();
    target.click();
  };

  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (fingers.current.size === 0) tap.current = { time: Date.now(), moved: 0, multi: false };
    else tap.current.multi = true;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const drag = (e: React.PointerEvent, scrollOnly: boolean) => {
    const last = fingers.current.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tap.current.moved += Math.abs(dx) + Math.abs(dy);
    if (scrollOnly || fingers.current.size > 1) {
      scrollFrom(posRef.current.x, posRef.current.y, -dx * 1.5, -dy * 1.5);
    } else {
      move(dx, dy);
    }
  };

  const up = (e: React.PointerEvent, canClick: boolean) => {
    fingers.current.delete(e.pointerId);
    const t = tap.current;
    if (canClick && fingers.current.size === 0 && !t.multi && t.moved < 8 && Date.now() - t.time < 300) click();
  };

  const button = "flex-1 h-10 rounded-lg bg-white/10 text-[12px] font-medium active:bg-white/25";

  return (
    <>
      <div
        className="fixed z-[120] pointer-events-none"
        style={{ left: pos.x, top: pos.y }}
        aria-hidden="true"
      >
        <svg width="20" height="24" viewBox="0 0 20 24">
          <path d="M1 1v18l5-4 3 8 4-2-3-7h7z" fill="#fff" stroke="#000" strokeWidth="1.5" />
        </svg>
      </div>
      <div ref={panelRef} data-no-swipe="true" className="fixed inset-x-0 bottom-0 z-[110] bg-[#111] text-white p-2 space-y-2 select-none">
        <div className="flex gap-2 h-44">
          <div
            aria-label="Trackpad"
            style={{ touchAction: "none" }}
            onPointerDown={down}
            onPointerMove={(e) => drag(e, false)}
            onPointerUp={(e) => up(e, true)}
            onPointerCancel={(e) => up(e, false)}
            className="flex-1 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-center text-[11px] text-white/40 px-4"
          >
            Drag to move · tap to click · two fingers to scroll
          </div>
          <div
            aria-label="Scroll strip"
            style={{ touchAction: "none" }}
            onPointerDown={down}
            onPointerMove={(e) => drag(e, true)}
            onPointerUp={(e) => up(e, false)}
            onPointerCancel={(e) => up(e, false)}
            className="w-11 rounded-xl bg-white/10 flex items-center justify-center text-[10px] text-white/50 [writing-mode:vertical-rl]"
          >
            scroll
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" className={button} onClick={() => window.dispatchEvent(new Event("skydive-back"))}>Back</button>
          <button type="button" className={button} onClick={click}>Click</button>
          <button type="button" className={button} onClick={onClose}>Keyboard</button>
        </div>
      </div>
    </>
  );
};
