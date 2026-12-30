import React, { useRef, useState } from "react";
import { ArrowBigUp, ArrowBigUpDash, CornerDownLeft, Delete, Globe } from "lucide-react";
import type { KeypadLayoutSettings } from "../../types/skydive";
import { DEFAULT_KEYPAD_LAYOUT } from "../../services/skydiveStore";

interface BuiltInKeypadProps {
  onKey: (char: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
  onMoveCursor?: (delta: number) => void;
  onOpenSettings?: () => void;
  layout?: KeypadLayoutSettings;
  previewMode?: boolean;
}

const LETTERS_ROW_1 = ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"];
const LETTERS_ROW_2 = ["a", "s", "d", "f", "g", "h", "j", "k", "l"];
const LETTERS_ROW_3 = ["z", "x", "c", "v", "b", "n", "m"];

const SYMBOLS_ROW_1 = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
const SYMBOLS_ROW_2 = ["@", "#", "$", "%", "&", "-", "+", "(", ")"];
const SYMBOLS_ROW_3 = ["*", '"', "'", ":", ";", "!", "?"];

/**
 * Translucent, BlackBerry-inspired built-in launcher keypad with customizable
 * sizing and horizontal spacebar trackpad cursor glide.
 */
export const BuiltInKeypad: React.FC<BuiltInKeypadProps> = ({
  onKey,
  onBackspace,
  onEnter,
  onMoveCursor,
  onOpenSettings,
  layout,
  previewMode = false,
}) => {
  const [shiftMode, setShiftMode] = useState<"off" | "once" | "lock">("off");
  const shifted = shiftMode !== "off";
  const lastShiftTap = useRef(0);
  const [symbolMode, setSymbolMode] = useState(false);
  const [cursorGlideActive, setCursorGlideActive] = useState<"left" | "right" | "idle" | null>(null);

  const glideStartX = useRef<number | null>(null);
  const glideLastStepX = useRef<number | null>(null);
  const glideMovedRef = useRef(false);
  const holdTimer = useRef(0);

  const cfg: KeypadLayoutSettings = {
    keyHeightPx: layout?.keyHeightPx ?? DEFAULT_KEYPAD_LAYOUT.keyHeightPx,
    rowSpacingPx: layout?.rowSpacingPx ?? DEFAULT_KEYPAD_LAYOUT.rowSpacingPx,
    keySpacingPx: layout?.keySpacingPx ?? DEFAULT_KEYPAD_LAYOUT.keySpacingPx,
    bottomPaddingPx:
      layout?.bottomPaddingPx ?? DEFAULT_KEYPAD_LAYOUT.bottomPaddingPx,
    fontSizePx: layout?.fontSizePx ?? DEFAULT_KEYPAD_LAYOUT.fontSizePx,
  };

  const handleChar = (raw: string) => {
    const ch = !symbolMode && shifted ? raw.toUpperCase() : raw;
    onKey(ch);
    if (!symbolMode && shiftMode === "once") {
      setShiftMode("off");
    }
  };

  const handleShift = () => {
    const now = Date.now();
    const doubleTap = now - lastShiftTap.current < 400;
    lastShiftTap.current = now;
    setShiftMode((mode) =>
      mode === "off" ? "once" : mode === "once" && doubleTap ? "lock" : "off"
    );
  };

  const preventFocusLoss = (e: React.PointerEvent) => {
    e.preventDefault();
  };

  // Keys act the moment they are touched; a click without a pointer comes from accessibility tools.
  const press = (action: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      preventFocusLoss(e);
      if (e.button === 0) action();
    },
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0) action();
    },
  });

  const handleSpacePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    glideStartX.current = e.clientX;
    glideLastStepX.current = e.clientX;
    glideMovedRef.current = false;
    if (!previewMode) {
      // Holding still on space opens the full trackpad.
      holdTimer.current = window.setTimeout(() => {
        glideStartX.current = null;
        glideLastStepX.current = null;
        window.dispatchEvent(new Event("skydive-trackpad"));
      }, 450);
    }
  };

  const handleSpacePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (glideLastStepX.current === null || glideStartX.current === null) return;
    const totalDx = e.clientX - glideStartX.current;
    if (!glideMovedRef.current && Math.abs(totalDx) >= 10) {
      glideMovedRef.current = true;
      window.clearTimeout(holdTimer.current);
      setCursorGlideActive("idle");
    }
    if (!glideMovedRef.current) return;

    const STEP_PX = 14;
    const deltaPx = e.clientX - glideLastStepX.current;
    const steps = Math.trunc(deltaPx / STEP_PX);
    if (steps !== 0) {
      glideLastStepX.current += steps * STEP_PX;
      onMoveCursor?.(steps);
      setCursorGlideActive(steps < 0 ? "left" : "right");
    }
  };

  const handleSpacePointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    window.clearTimeout(holdTimer.current);
    if (glideStartX.current === null) return;
    const moved = glideMovedRef.current;
    glideStartX.current = null;
    glideLastStepX.current = null;
    glideMovedRef.current = false;
    setCursorGlideActive(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!moved) {
      onKey(" ");
    }
  };

  const row1 = symbolMode ? SYMBOLS_ROW_1 : LETTERS_ROW_1;
  const row2 = symbolMode ? SYMBOLS_ROW_2 : LETTERS_ROW_2;
  const row3 = symbolMode ? SYMBOLS_ROW_3 : LETTERS_ROW_3;

  const keyStyle: React.CSSProperties = {
    height: `${cfg.keyHeightPx}px`,
    fontSize: `${cfg.fontSizePx}px`,
  };

  const bottomKeyHeight = Math.max(32, Math.round(cfg.keyHeightPx * 0.88));

  return (
    <div
      data-no-swipe="true"
      aria-label="Built-in Keypad"
      style={{
        paddingBottom: `${cfg.bottomPaddingPx}px`,
        rowGap: `${cfg.rowSpacingPx}px`,
      }}
      className={`relative z-20 shrink-0 w-full ${
        previewMode ? "rounded-2xl bg-[#171717] px-2 pt-2.5" : "max-w-xl mx-auto px-2 sm:px-4 pt-1"
      } flex flex-col select-none`}
    >
      {/* Row 1 */}
      <div
        style={{ columnGap: `${cfg.keySpacingPx}px` }}
        className="grid grid-cols-10 items-center"
      >
        {row1.map((k) => {
          const display = !symbolMode && shifted ? k.toUpperCase() : k;
          return (
            <button
              key={k}
              type="button"
              style={keyStyle}
              {...press(() => handleChar(k))}
              className="rounded-lg flex items-center justify-center font-light text-[#F5F5F5]/92 hover:bg-[#FFFFFF]/10 active:bg-[#FFFFFF]/22 "
            >
              {display}
            </button>
          );
        })}
      </div>

      {/* Subtle hairline divider */}
      <div className="mx-3 h-px bg-[#FFFFFF]/10" />

      {/* Row 2 */}
      <div
        style={{ columnGap: `${cfg.keySpacingPx}px` }}
        className="grid grid-cols-9 items-center px-3 sm:px-5"
      >
        {row2.map((k) => {
          const display = !symbolMode && shifted ? k.toUpperCase() : k;
          return (
            <button
              key={k}
              type="button"
              style={keyStyle}
              {...press(() => handleChar(k))}
              className="rounded-lg flex items-center justify-center font-light text-[#F5F5F5]/92 hover:bg-[#FFFFFF]/10 active:bg-[#FFFFFF]/22 "
            >
              {display}
            </button>
          );
        })}
      </div>

      <div className="mx-3 h-px bg-[#FFFFFF]/10" />

      {/* Row 3 */}
      <div
        style={{ columnGap: `${cfg.keySpacingPx}px` }}
        className="flex items-center justify-between px-1"
      >
        <button
          type="button"
          style={{ height: `${cfg.keyHeightPx}px` }}
          onPointerDown={preventFocusLoss}
          onClick={handleShift}
          aria-label={shiftMode === "lock" ? "Caps Lock on" : "Shift, double tap for Caps Lock"}
          aria-pressed={shifted}
          disabled={symbolMode}
          className={`w-10 sm:w-11 rounded-lg flex items-center justify-center transition-all active:scale-95 shrink-0 ${
            shifted && !symbolMode
              ? "text-[#FFFFFF] bg-[#FFFFFF]/18"
              : "text-[#D4D4D4]/85 hover:bg-[#FFFFFF]/10 disabled:opacity-30"
          }`}
        >
          {shiftMode === "lock" ? (
            <ArrowBigUpDash className="w-[19px] h-[19px] fill-current" />
          ) : (
            <ArrowBigUp
              className={`w-[19px] h-[19px] ${
                shifted && !symbolMode ? "fill-current" : ""
              }`}
            />
          )}
        </button>

        <div
          style={{ columnGap: `${cfg.keySpacingPx}px` }}
          className="flex-1 grid grid-cols-7 items-center"
        >
          {row3.map((k) => {
            const display = !symbolMode && shifted ? k.toUpperCase() : k;
            return (
              <button
                key={k}
                type="button"
                style={keyStyle}
                {...press(() => handleChar(k))}
                className="rounded-lg flex items-center justify-center font-light text-[#F5F5F5]/92 hover:bg-[#FFFFFF]/10 active:bg-[#FFFFFF]/22 "
              >
                {display}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          style={{ height: `${cfg.keyHeightPx}px` }}
          {...press(onBackspace)}
          aria-label="Backspace"
          className="w-10 sm:w-11 rounded-lg flex items-center justify-center text-[#D4D4D4]/85 hover:bg-[#FFFFFF]/10 active:bg-[#FFFFFF]/22 active:scale-95 transition-all shrink-0"
        >
          <Delete className="w-[18px] h-[18px]" />
        </button>
      </div>

      {/* Row 4 — Spacebar doubles as horizontal cursor trackpad */}
      <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            style={{ height: `${bottomKeyHeight}px` }}
            onPointerDown={preventFocusLoss}
            onClick={() => setSymbolMode((m) => !m)}
            aria-label={symbolMode ? "Switch to letters" : "Switch to symbols and numbers"}
            className={`px-2 rounded-lg text-[11px] font-medium tracking-wide transition-all active:scale-95 ${
              symbolMode
                ? "text-[#FFFFFF] bg-[#FFFFFF]/16"
                : "text-[#D4D4D4]/85 hover:bg-[#FFFFFF]/10"
            }`}
          >
            {symbolMode ? "ABC" : "123"}
          </button>
          <span className="text-[#FFFFFF]/25 text-[10px]">|</span>
          <button
            type="button"
            style={{ height: `${bottomKeyHeight}px` }}
            onPointerDown={preventFocusLoss}
            onClick={() => onOpenSettings?.()}
            aria-label="Open keyboard settings"
            className="w-7 rounded-lg flex items-center justify-center text-[#D4D4D4]/80 hover:bg-[#FFFFFF]/10 active:scale-95 transition-all"
          >
            <Globe className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          style={{ height: `${bottomKeyHeight}px`, touchAction: "none" }}
          onPointerDown={handleSpacePointerDown}
          onPointerMove={handleSpacePointerMove}
          onPointerUp={handleSpacePointerEnd}
          onPointerCancel={handleSpacePointerEnd}
          aria-label="Space bar and cursor glide trackpad"
          title="Tap for space · Glide to move cursor · Hold for trackpad"
          className={`flex-1 rounded-lg flex items-center justify-center text-[12.5px] font-light tracking-wide transition-colors ${
            cursorGlideActive
              ? "bg-[#FFFFFF]/18 text-[#FFFFFF]"
              : "text-[#D4D4D4]/80 hover:bg-[#FFFFFF]/8 active:bg-[#FFFFFF]/14"
          }`}
        >
          {cursorGlideActive === "left"
            ? "‹ cursor"
            : cursorGlideActive === "right"
            ? "cursor ›"
            : cursorGlideActive === "idle"
            ? "‹ cursor ›"
            : "space · hold for trackpad"}
        </button>

        <button
          type="button"
          style={{ height: `${bottomKeyHeight}px` }}
          onPointerDown={preventFocusLoss}
          onClick={onEnter}
          aria-label="Enter"
          className="w-12 rounded-lg flex items-center justify-center text-[#F5F5F5]/90 hover:bg-[#FFFFFF]/10 active:bg-[#FFFFFF]/22 active:scale-95 transition-all shrink-0"
        >
          <CornerDownLeft className="w-[18px] h-[18px]" />
        </button>
      </div>
    </div>
  );
};
