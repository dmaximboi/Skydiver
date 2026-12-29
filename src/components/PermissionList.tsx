import React from "react";
import { openAppSettings, requestPermission, useDevice, type PermissionName } from "../services/device";
import {
  hasNativeNotificationAccess,
  hasNativeNotificationFeature,
  openNativeNotificationAccessSettings,
} from "../services/nativeBridge";

const ITEMS: Array<[PermissionName, string, string]> = [
  ["media", "Photos, videos and music", "Shows your media in Gallery and Phone Intelligence. File names can be shared with your AI when you ask about them."],
  ["contacts", "Contacts", "Finds people in Call and Message."],
  ["microphone", "Microphone", "Live voice and voice notes, only after you tap the mic."],
  ["camera", "Camera", "Takes photos when you open Camera."],
  ["location", "Approximate location", "Local weather."],
];

const Row: React.FC<{ title: string; text: string; on: boolean; onAllow: () => void }> = ({ title, text, on, onAllow }) => (
  <div className="flex items-start gap-3 py-3 border-b border-[#E5E5E5]">
    <div className="flex-1 min-w-0">
      <p className="text-[14px] font-medium">{title}</p>
      <p className="text-[12px] leading-snug text-[#737373]">{text}</p>
    </div>
    <button
      type="button"
      disabled={on}
      onClick={onAllow}
      className="shrink-0 px-4 py-2 rounded-full text-[12px] font-semibold bg-[#171717] text-white disabled:bg-[#F5F5F5] disabled:text-[#737373]"
    >
      {on ? "Allowed" : "Allow"}
    </button>
  </div>
);

export const PermissionList: React.FC = () => {
  const { status } = useDevice();
  if (!status) return <p className="px-4 py-3 text-[13px] text-[#737373]">Permissions are managed in the Android app.</p>;
  return (
    <div className="px-4 text-[#171717]">
      {ITEMS.map(([name, title, text]) => (
        <Row key={name} title={title} text={text} on={status[name]} onAllow={() => requestPermission(name)} />
      ))}
      {hasNativeNotificationFeature() && (
        <Row
          title="Notifications"
          text="Shows other apps' notifications on your home screen. Opens an Android settings page."
          on={hasNativeNotificationAccess()}
          onAllow={openNativeNotificationAccessSettings}
        />
      )}
      <button type="button" onClick={openAppSettings} className="py-3 text-[12px] underline text-[#525252]">
        No prompt appearing? Open Android app settings
      </button>
    </div>
  );
};
