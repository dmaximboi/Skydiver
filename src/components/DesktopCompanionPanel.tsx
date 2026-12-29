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
              Assistant activity
            </h2>
            <p className="text-[11.5px] text-[#A3A3A3]">
              Eye state: {eyeState} · Task status: {liveTask?.status || "Idle"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="w-9 h-9 rounded-full bg-[#F5F5F5] flex items-center justify-center hover:bg-[#E5E5E5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Executor Log */}
        <div className="rounded-2xl bg-[#171717] text-[#FFFFFF] p-4 space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            <h3 className="text-[13px] font-bold">Recent actions</h3>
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
