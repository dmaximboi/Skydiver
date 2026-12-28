import React from "react";

export const APP_LOGO_SRC =
  "/assets/aistudio/03ea0ef7-f92c-4ebe-a3a3-b650ef98248f_4864f653.jpg";

interface BrandLogoProps {
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  surface?: "light" | "dark" | "plain";
  alt?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  xs: "w-5 h-5 rounded-md p-[2px]",
  sm: "w-7 h-7 rounded-lg p-[2px]",
  md: "w-9 h-9 rounded-xl p-[3px]",
  lg: "w-11 h-11 rounded-2xl p-1",
  xl: "w-14 h-14 rounded-2xl p-1.5",
};

/**
 * Reusable monochrome parachute logo badge rendered across launcher headers,
 * AI inputs, assistant panel, menus, and settings.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = "sm",
  surface = "light",
  alt = "Launcher logo",
  className = "",
}) => {
  const containerClass =
    surface === "plain"
      ? SIZE_CLASSES[size].replace(/p-\S+/, "")
      : surface === "dark"
      ? `${SIZE_CLASSES[size]} bg-[#F0F0F0] ring-1 ring-[#FFFFFF]/20 shadow-sm`
      : `${SIZE_CLASSES[size]} bg-[#EFEFEF] border border-[#E5E5E5]`;

  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden shrink-0 ${containerClass} ${className}`}
    >
      <img
        src={APP_LOGO_SRC}
        alt={alt}
        draggable={false}
        className="w-full h-full object-contain mix-blend-multiply select-none"
      />
    </span>
  );
};
