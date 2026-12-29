import React from "react";
import {
  hasNativeNotificationAccess,
  hasNativeNotificationFeature,
  openNativeNotificationAccessSettings,
} from "../services/nativeBridge";

export const FULL_APK = "https://github.com/dmaximboi/Skydiver/releases/latest/download/SkyDive-full.apk";

/** Explains why the notification list is empty and how to fix it. */
export const NotificationNotice: React.FC = () => {
  if (!window.NativeLauncher || hasNativeNotificationAccess()) return null;
  const full = hasNativeNotificationFeature();
  return (
    <div className="p-3 text-center text-[11px] leading-snug text-[#A3A3A3] space-y-2">
      <p>
        {full
          ? "Notification access is off. If Android blocks the switch, open App info > ⋮ > Allow restricted settings."
          : "Reading notifications needs SkyDive Full. It installs over this app."}
      </p>
      <button
        type="button"
        onClick={() => (full ? openNativeNotificationAccessSettings() : window.open(FULL_APK, "_blank"))}
        className="px-3 py-1.5 rounded-full bg-white text-black font-semibold"
      >
        {full ? "Allow access" : "Get SkyDive Full"}
      </button>
    </div>
  );
};
