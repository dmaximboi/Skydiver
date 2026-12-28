import React from "react";
import {
  CheckCircle2,
  ShieldCheck,
  Smartphone,
  Vibrate,
  X,
} from "lucide-react";
import type {
  ActionExecutionLog,
  EyeState,
  LiveTaskNotification,
} from "../types/skydive";

interface SensorToolsDrawerProps {
  open: boolean;
  onClose: () => void;
  eyeState: EyeState;
  deviceTilt: { x: number; y: number };
  liveTask: LiveTaskNotification | null;
  executionLogs: ActionExecutionLog[];
  onSetTilt: (x: number, y: number) => void;
  onShakePhone: () => void;
  onRunPrompt: (prompt: string) => void;
  isBusy: boolean;
}

const SAMPLE_COMMANDS = [
  "Write a professional proposal letter for IQR Studio mobile launch as a DOCX file.",
  "Build a minimalist monochrome developer portfolio website with HTML, CSS, and JavaScript.",
  "Create an XLSX expense tracker spreadsheet with Category, Item, Cost, and Status columns.",
  "Open my Phone Intelligence storage overview.",
  "Create a note containing rice 60kg, beans 40kg, and yam 30kg, then play yesterday's music.",
  "Find the picture I took yesterday.",
];

export const SensorToolsDrawer: React.FC<SensorToolsDrawerProps> = ({
  open,
  onClose,
  eyeState,
  deviceTilt,
  liveTask,
  executionLogs,
  onSetTilt,
  onShakePhone,
  onRunPrompt,
  isBusy,
}) => {
  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-50 bg-[#000000]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#FFFFFF] text-[#171717] border border-[#E5E5E5] p-5 space-y-4 shadow-2xl skydive-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
          <div>
            <h2 className="text-[16px] font-bold">
              Sensors, Prompts & Action Executor
            </h2>
            <p className="text-[11.5px] text-[#A3A3A3]">
              Eye state: {eyeState} · Task status: {liveTask?.status || "Idle"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close simulator panel"
            className="w-9 h-9 rounded-full bg-[#F5F5F5] flex items-center justify-center hover:bg-[#E5E5E5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Device Position & Counter-Gaze */}
        <div className="rounded-2xl bg-[#F5F5F5] border border-[#E5E5E5] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <Smartphone className="w-4 h-4" />
                <h3 className="text-[13px] font-bold">
                  Device Tilt & Counter-Gaze
                </h3>
              </div>
              <p className="text-[11px] text-[#A3A3A3] mt-0.5">
                Tilting left turns eyes right to stay focused on the user
              </p>
            </div>
            <button
              type="button"
              onClick={onShakePhone}
              className="px-3 py-1.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Vibrate className="w-3.5 h-3.5" />
              Shake
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {[
              { label: "Left", x: -1, y: 0 },
              { label: "Up", x: 0, y: -1 },
              { label: "Center", x: 0, y: 0 },
              { label: "Down", x: 0, y: 1 },
              { label: "Right", x: 1, y: 0 },
            ].map((preset) => {
              const active =
                Math.abs(deviceTilt.x - preset.x) < 0.2 &&
                Math.abs(deviceTilt.y - preset.y) < 0.2;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onSetTilt(preset.x, preset.y)}
                  className={`py-2 rounded-xl text-[11.5px] font-semibold border transition-colors ${
                    active
                      ? "bg-[#171717] text-[#FFFFFF] border-[#171717]"
                      : "bg-[#FFFFFF] text-[#262626] border-[#E5E5E5] hover:border-[#171717]"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Natural-Language Commands */}
        <div className="space-y-2">
          <h3 className="text-[13px] font-bold">Quick Natural-Language Commands</h3>
          <div className="grid grid-cols-1 gap-1.5">
            {SAMPLE_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                disabled={isBusy}
                onClick={() => {
                  onClose();
                  onRunPrompt(cmd);
                }}
                className="text-left px-3 py-2 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] text-[12px] hover:border-[#171717] transition-colors disabled:opacity-50"
              >
                “{cmd}”
              </button>
            ))}
          </div>
        </div>

        {/* Action Executor Log */}
        <div className="rounded-2xl bg-[#171717] text-[#FFFFFF] p-4 space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            <h3 className="text-[13px] font-bold">Android Action Executor Log</h3>
          </div>
          {executionLogs.length === 0 ? (
            <p className="text-[11.5px] text-[#A3A3A3]">
              No actions executed yet in this session.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-[140px] overflow-y-auto skydive-scroll skydive-scroll-dark">
              {executionLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-2 text-[11px] border-t border-[#262626] pt-1.5"
                >
                  <div className="flex items-start gap-1.5 min-w-0">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span className="truncate">
                      {log.action} · {log.detail}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-[10px] text-[#A3A3A3] shrink-0">
                    {log.timestamp}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
