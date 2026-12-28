import React from "react";
import { Check, Loader2, ShieldAlert, X } from "lucide-react";
import type { LiveTaskNotification } from "../../types/skydive";

interface TaskStatusNotificationProps {
  task: LiveTaskNotification | null;
  onDismiss: () => void;
  onCancel?: () => void;
}

export const TaskStatusNotification: React.FC<TaskStatusNotificationProps> = ({
  task,
  onDismiss,
  onCancel,
}) => {
  if (!task || task.status === "Idle") return null;

  const isRunning =
    task.status === "Request received" ||
    task.status === "Planning" ||
    task.status === "Running";

  const isError = task.status === "Failed" || task.status === "Waiting for permission";

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full rounded-2xl bg-[#171717] text-[#FFFFFF] border border-[#262626] px-3.5 py-2.5 shadow-md"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-6 h-6 rounded-full bg-[#262626] flex items-center justify-center shrink-0 mt-0.5">
            {isRunning ? (
              <Loader2 className="w-3.5 h-3.5 text-[#FFFFFF] animate-spin" />
            ) : isError ? (
              <ShieldAlert className="w-3.5 h-3.5 text-[#FFFFFF]" />
            ) : (
              <Check className="w-3.5 h-3.5 text-[#FFFFFF]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] font-semibold text-[#FFFFFF] truncate">
                {task.title}
              </span>
              <span className="text-[10.5px] font-mono-tabular text-[#A3A3A3] shrink-0">
                · {task.status}
              </span>
            </div>
            <p className="text-[11px] text-[#E5E5E5] truncate mt-0.5">
              {task.error || task.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isRunning && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-[10.5px] font-medium text-[#A3A3A3] hover:text-[#FFFFFF] px-1.5 py-0.5"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss task status"
            className="w-6 h-6 rounded-full flex items-center justify-center text-[#A3A3A3] hover:text-[#FFFFFF] hover:bg-[#262626]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Monochrome progress track */}
      <div className="mt-2 h-1 w-full rounded-full bg-[#262626] overflow-hidden">
        <div
          className="h-full bg-[#FFFFFF] transition-all duration-300"
          style={{ width: `${Math.max(8, Math.min(100, task.progress))}%` }}
        />
      </div>
    </div>
  );
};
