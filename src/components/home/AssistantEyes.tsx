import React, { useEffect, useState } from "react";
import type { EyeState } from "../../types/skydive";

interface AssistantEyesProps {
  state: EyeState;
  gaze: { x: number; y: number }; // normalized -1 to 1
  onInteract?: () => void;
}

export const AssistantEyes: React.FC<AssistantEyesProps> = ({
  state,
  gaze,
  onInteract,
}) => {
  const [blink, setBlink] = useState(false);
  const [scanOffset, setScanOffset] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      if (state === "idle" || state === "listening") {
        setBlink(true);
        setTimeout(() => setBlink(false), 140);
      }
    }, 4200);
    return () => clearInterval(interval);
  }, [state]);

  useEffect(() => {
    if (state !== "thinking") {
      setScanOffset(0);
      return;
    }
    let dir = 1;
    const interval = setInterval(() => {
      setScanOffset((prev) => {
        if (prev >= 6) dir = -1;
        if (prev <= -6) dir = 1;
        return prev + dir * 3;
      });
    }, 180);
    return () => clearInterval(interval);
  }, [state]);

  const clampedX = Math.max(-1, Math.min(1, gaze.x));
  const clampedY = Math.max(-1, Math.min(1, gaze.y));

  const pupilX = state === "thinking" ? scanOffset : clampedX * 7;
  const pupilY = state === "shake" ? -3 : clampedY * 4;

  const isSquinted = state === "executing";
  const isCompleted = state === "completed";
  const isListening = state === "listening";
  const isShake = state === "shake";

  const statusLabel =
    state === "listening"
      ? "Listening"
      : state === "thinking"
        ? "Thinking"
        : state === "executing"
          ? "Executing"
          : state === "completed"
            ? "Done"
            : "Ready";

  return (
    <button
      type="button"
      onClick={onInteract}
      aria-label={`Assistant Eyes (${statusLabel})`}
      className={`relative w-full h-[clamp(58px,9dvh,88px)] rounded-[24px] md:rounded-[28px] bg-[#000000] border border-[#262626] overflow-hidden flex items-center justify-center shadow-sm transition-transform duration-200 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] ${
        isShake ? "translate-x-1 -translate-y-0.5 scale-[1.01]" : ""
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,#262626_0%,#000000_70%)] opacity-80"
      />

      {/* Top center SkyDive notch */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 bg-[#171717] border-x border-b border-[#262626] rounded-b-xl px-3 py-0.5">
        <span className="text-[10px] md:text-[11px] font-semibold tracking-wide text-[#FFFFFF]">
          {statusLabel}
        </span>
      </div>

      {/* Robotic Monochrome Eyes Pair — spaced wide apart clear of center notch */}
      <div className="relative z-10 w-full max-w-[330px] sm:max-w-[420px] flex items-center justify-between px-5 sm:px-8 pt-3.5 scale-[0.84] sm:scale-95 md:scale-100">
        {[0, 1].map((eyeIdx) => (
          <div
            key={eyeIdx}
            className="relative w-[72px] h-[40px] flex items-center justify-center shrink-0"
          >
            <div
              className={`relative w-[64px] rounded-full bg-[#171717] border transition-all duration-200 flex items-center justify-center overflow-hidden ${
                isListening
                  ? "border-[#FFFFFF] scale-105"
                  : isSquinted
                    ? "border-[#A3A3A3]"
                    : "border-[#262626]"
              }`}
              style={{
                height: blink
                  ? "4px"
                  : isSquinted
                    ? "26px"
                    : isCompleted
                      ? "30px"
                      : "38px",
              }}
            >
              <div
                className="relative w-[32px] h-[32px] rounded-full border border-[#A3A3A3]/70 bg-[#262626] flex items-center justify-center transition-transform duration-150 ease-out"
                style={{
                  transform: `translate(${pupilX}px, ${pupilY}px) scale(${
                    isListening ? 1.08 : 1
                  })`,
                }}
              >
                <svg
                  viewBox="0 0 36 36"
                  className={`absolute inset-0 w-full h-full transition-transform duration-500 ${
                    state === "thinking" || state === "executing" ? "rotate-45" : ""
                  }`}
                >
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    strokeDasharray="2 3"
                    opacity={
                      state === "executing" || state === "completed" || isListening
                        ? "0.95"
                        : "0.65"
                    }
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="11.5"
                    fill="none"
                    stroke="#E5E5E5"
                    strokeWidth="1.2"
                    opacity="0.85"
                  />
                </svg>

                <div className="relative w-[13px] h-[13px] rounded-full bg-[#000000] border border-[#FFFFFF]/30 flex items-center justify-center">
                  <div className="w-[4px] h-[4px] rounded-full bg-[#FFFFFF] -translate-x-0.5 -translate-y-0.5" />
                </div>
              </div>

              {isListening && (
                <div className="pointer-events-none absolute inset-1 rounded-full border border-[#FFFFFF]/40 animate-ping" />
              )}
            </div>
          </div>
        ))}
      </div>
    </button>
  );
};
