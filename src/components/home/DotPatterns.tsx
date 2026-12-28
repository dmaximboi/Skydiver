import React from "react";
import type { SkyDiveSettings } from "../../types/skydive";
import { WALLPAPER_OPTIONS } from "../../services/skydiveStore";

interface DotCornerProps {
  color: string;
}

/**
 * Exact 45-degree diagonal staggered dot matrix matching the SkyDive sketch & reference:
 * diagonal lines running bottom-left to top-right (/) tucked into the corner triangle.
 */
export const TopLeftDotPattern: React.FC<DotCornerProps> = ({ color }) => {
  const dots: Array<{ cx: number; cy: number; r: number; o: number }> = [];
  const step = 11.5;

  for (let row = 0; row < 14; row++) {
    for (let col = 0; col < 14; col++) {
      // Stagger alternate rows along 45deg lattice
      const u = col * step + (row % 2 === 1 ? step * 0.5 : 0);
      const v = row * step * 0.88;
      // Rotate coordinates so stripes run bottom-left -> top-right (/) cleanly in upper-left
      const x = 6 + u * 0.86 - v * 0.35;
      const y = 6 + v * 0.92 + u * 0.12;

      // Diagonal boundary matching reference image corner triangle
      const bound = x * 0.92 + y * 1.05;
      if (x < 3 || y < 3 || bound > 142) continue;

      const t = bound / 142;
      const r = t < 0.55 ? 2.3 : t < 0.82 ? 1.95 : 1.5;
      const o = t < 0.65 ? 0.92 : t < 0.88 ? 0.72 : 0.45;
      dots.push({ cx: Number(x.toFixed(1)), cy: Number(y.toFixed(1)), r, o });
    }
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 155 155"
      className="pointer-events-none absolute top-0 left-0 w-[108px] h-[108px] sm:w-[132px] sm:h-[132px] md:w-[164px] md:h-[164px] select-none z-0"
    >
      {dots.map((d, idx) => (
        <circle key={idx} cx={d.cx} cy={d.cy} r={d.r} fill={color} opacity={d.o} />
      ))}
    </svg>
  );
};

export const BottomRightDotPattern: React.FC<DotCornerProps> = ({ color }) => {
  const dots: Array<{ cx: number; cy: number; r: number; o: number }> = [];
  const step = 11.5;

  for (let row = 0; row < 14; row++) {
    for (let col = 0; col < 14; col++) {
      const u = col * step + (row % 2 === 1 ? step * 0.5 : 0);
      const v = row * step * 0.88;
      const dx = 6 + u * 0.86 - v * 0.35;
      const dy = 6 + v * 0.92 + u * 0.12;

      const bound = dx * 0.92 + dy * 1.05;
      if (dx < 3 || dy < 3 || bound > 136) continue;

      const t = bound / 136;
      const r = t < 0.55 ? 2.3 : t < 0.82 ? 1.95 : 1.5;
      const o = t < 0.65 ? 0.92 : t < 0.88 ? 0.72 : 0.45;
      dots.push({
        cx: Number((150 - dx).toFixed(1)),
        cy: Number((150 - dy).toFixed(1)),
        r,
        o,
      });
    }
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 150 150"
      className="pointer-events-none absolute bottom-0 right-0 w-[104px] h-[104px] sm:w-[128px] sm:h-[128px] md:w-[158px] md:h-[158px] select-none z-0"
    >
      {dots.map((d, idx) => (
        <circle key={idx} cx={d.cx} cy={d.cy} r={d.r} fill={color} opacity={d.o} />
      ))}
    </svg>
  );
};

interface WallpaperBackgroundProps {
  settings: SkyDiveSettings;
  isLandscape?: boolean;
}

export const WallpaperBackground: React.FC<WallpaperBackgroundProps> = ({
  settings,
  isLandscape = false,
}) => {
  const activeWallpaper = WALLPAPER_OPTIONS.find(
    (w) => w.id === settings.wallpaperId
  );

  // Image wallpaper theme
  if (activeWallpaper?.imageUrl) {
    const isLightTone = activeWallpaper.tone === "light";
    const framing = settings.wallpaperFraming ?? {
      fit: "cover",
      zoom: 1,
      posX: 50,
      posY: 50,
    };
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${
          isLightTone ? "bg-[#F5F5F5]" : "bg-[#0A0A0A]"
        }`}
      >
        <img
          src={activeWallpaper.imageUrl}
          alt=""
          style={{
            objectFit: framing.fit,
            objectPosition: `${framing.posX}% ${framing.posY}%`,
            transform: `scale(${framing.zoom})`,
            transformOrigin: `${framing.posX}% ${framing.posY}%`,
          }}
          className={`w-full h-full transition-transform duration-200 ${
            settings.monochromeWallpaper ? "grayscale contrast-105" : ""
          }`}
        />
        {/* Measured monochrome scrim so greeting, clock, and widgets stay legible */}
        <div
          className={`absolute inset-0 ${
            isLightTone
              ? "bg-gradient-to-b from-[#FFFFFF]/70 via-[#F5F5F5]/45 to-[#FFFFFF]/65"
              : "bg-gradient-to-b from-[#000000]/55 via-[#171717]/35 to-[#000000]/65"
          }`}
        />
        {settings.showDots && (
          <>
            <TopLeftDotPattern color={isLightTone ? "#171717" : "#FFFFFF"} />
            <BottomRightDotPattern color={isLightTone ? "#171717" : "#FFFFFF"} />
          </>
        )}
      </div>
    );
  }

  // Default SkyDive Dot Split / Light / Dark wallpaper theme
  const isSplit = settings.themeMode === "split";
  const isDarkAll = settings.themeMode === "dark";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 ${
        isDarkAll ? "bg-[#171717]" : "bg-[#F5F5F5]"
      }`}
    >
      {isSplit && (
        <div className="absolute inset-0 flex">
          <div
            className={`h-full bg-[#F5F5F5] ${
              isLandscape ? "w-[67%]" : "w-[calc(50%+min(17vw,132.6px))]"
            }`}
          />
          <div className="w-px h-full bg-[#A3A3A3]/45" />
          <div className="flex-1 h-full bg-[#171717]" />
        </div>
      )}

      {settings.showDots && (
        <>
          <TopLeftDotPattern color={isDarkAll ? "#FFFFFF" : "#171717"} />
          <BottomRightDotPattern
            color={settings.themeMode === "light" ? "#171717" : "#FFFFFF"}
          />
        </>
      )}
    </div>
  );
};
