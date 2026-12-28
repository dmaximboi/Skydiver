import React from "react";

interface MonoSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  onDark?: boolean;
  disabled?: boolean;
  size?: "sm" | "md";
}

export const MonoSwitch: React.FC<MonoSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
  onDark = false,
  disabled = false,
  size = "md",
}) => {
  const trackClass = onDark
    ? checked
      ? "bg-[#FFFFFF] border-[#FFFFFF]"
      : "bg-[#262626] border-[#404040]"
    : checked
      ? "bg-[#171717] border-[#171717]"
      : "bg-[#E5E5E5] border-[#A3A3A3]/70";

  const isSmall = size === "sm";

  const thumbClass = onDark
    ? checked
      ? `bg-[#171717] ${isSmall ? "translate-x-4" : "translate-x-5"}`
      : "bg-[#A3A3A3] translate-x-0"
    : checked
      ? `bg-[#FFFFFF] ${isSmall ? "translate-x-4" : "translate-x-5"}`
      : "bg-[#FFFFFF] translate-x-0 shadow-xs";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717] disabled:opacity-40 ${
        isSmall ? "h-5 w-9" : "h-6 w-11"
      } ${trackClass}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block rounded-full transition-transform duration-200 ${
          isSmall ? "h-3.5 w-3.5" : "h-4.5 w-4.5"
        } ${thumbClass}`}
      />
    </button>
  );
};
