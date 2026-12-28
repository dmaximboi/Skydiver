import React from "react";
import { Bell, ChevronDown, ChevronUp, X } from "lucide-react";
import type { SkyDiveNotificationItem } from "../../types/skydive";

interface NotificationWidgetProps {
  notifications: SkyDiveNotificationItem[];
  expanded: boolean;
  onToggleExpand: () => void;
  onDismiss: (id: string) => void;
  onSelectNotification: (item: SkyDiveNotificationItem) => void;
}

export const NotificationWidget: React.FC<NotificationWidgetProps> = ({
  notifications,
  expanded,
  onToggleExpand,
  onDismiss,
  onSelectNotification,
}) => {
  return (
    <div
      className={`rounded-[22px] bg-[#171717] text-[#FFFFFF] border border-[#262626] shadow-[0_6px_18px_rgba(0,0,0,0.18)] flex flex-col overflow-hidden transition-all duration-300 ease-out w-full ${
        expanded ? "flex-1 min-h-0 h-full" : "shrink-0 h-[40px]"
      }`}
    >
      {/* Header row */}
      <div
        className={`flex items-center justify-between px-3 h-[40px] shrink-0 ${
          expanded ? "border-b border-[#262626]" : ""
        }`}
      >
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          className="flex items-center gap-1.5 text-left flex-1 min-w-0 focus:outline-none"
        >
          <Bell className="w-3.5 h-3.5 text-[#FFFFFF] stroke-[1.9] shrink-0" />
          <span className="text-[11.5px] md:text-[12.5px] font-semibold tracking-tight text-[#FFFFFF] truncate">
            Notifications
          </span>
          <span className="font-mono-tabular text-[10.5px] text-[#A3A3A3] shrink-0">
            · {notifications.length}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleExpand}
          aria-label={expanded ? "Collapse notifications" : "Expand notifications"}
          className="w-6 h-6 rounded-full flex items-center justify-center text-[#A3A3A3] hover:text-[#FFFFFF] hover:bg-[#262626] transition-colors shrink-0"
        >
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Expanded scrollable list */}
      {expanded && (
        <div className="flex-1 min-h-0 overflow-y-auto skydive-scroll skydive-scroll-dark divide-y divide-[#262626]">
          {notifications.length === 0 ? (
            <div className="px-3 py-6 text-center text-[11px] text-[#A3A3A3]">
              No active notifications
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className="group flex items-start justify-between gap-1.5 px-3 py-1.5 md:py-2 hover:bg-[#262626]/60 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectNotification(item)}
                  className="flex-1 min-w-0 text-left focus:outline-none"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] md:text-[12px] font-semibold text-[#FFFFFF] truncate">
                      {item.app}
                    </span>
                    <span className="font-mono-tabular text-[9.5px] md:text-[10px] text-[#A3A3A3] shrink-0">
                      {item.time}
                    </span>
                  </div>
                  <p className="text-[10.5px] md:text-[11.5px] text-[#E5E5E5]/85 truncate mt-0.5">
                    {item.body}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onDismiss(item.id)}
                  aria-label={`Dismiss ${item.app} notification`}
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[#A3A3A3] hover:text-[#FFFFFF] hover:bg-[#262626] shrink-0 mt-0.5 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
