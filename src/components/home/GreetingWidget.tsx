import React from "react";

interface GreetingWidgetProps {
  userName: string;
  now: Date;
  onDark?: boolean;
  onTapProfile?: () => void;
}

export const GreetingWidget: React.FC<GreetingWidgetProps> = ({
  userName,
  now,
  onDark = false,
  onTapProfile,
}) => {
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good Morning," : hour < 17 ? "Good Afternoon," : "Good Evening,";

  return (
    <button
      type="button"
      onClick={onTapProfile}
      className="text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171717] rounded-lg px-0.5 py-0 transition-opacity active:opacity-75"
      title="Edit profile name in Settings"
    >
      <p
        className={`text-[12px] sm:text-[13.5px] md:text-[15px] font-medium tracking-tight leading-tight ${
          onDark ? "text-[#E5E5E5]" : "text-[#262626]"
        }`}
      >
        {greeting}
      </p>
      <div className="inline-flex flex-col">
        <h1
          className={`text-[19px] sm:text-[22px] md:text-[26px] font-bold tracking-tight leading-tight ${
            onDark ? "text-[#FFFFFF]" : "text-[#000000]"
          }`}
        >
          {userName || "there"}
        </h1>
        <svg
          aria-hidden="true"
          viewBox="0 0 88 6"
          className="w-14 sm:w-16 md:w-20 h-1.5 mt-0.5 overflow-visible"
        >
          <path
            d="M 1 4 Q 24 1 46 3.5 T 86 2.5"
            fill="none"
            stroke={onDark ? "#A3A3A3" : "#171717"}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </button>
  );
};
