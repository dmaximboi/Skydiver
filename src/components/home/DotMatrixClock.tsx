import React from "react";
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Loader2,
  MapPin,
  Sun,
} from "lucide-react";
import type { WeatherData } from "../../types/skydive";

// 5x7 dot-matrix glyphs for 0-9 and colon
const GLYPHS: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ":": ["0", "0", "1", "0", "1", "0", "0"],
};

interface DotMatrixClockProps {
  now: Date;
  format: "12h" | "24h";
  onToggleFormat: () => void;
  weather: WeatherData | null;
  weatherLoading: boolean;
  tempUnit: "C" | "F";
  onOpenWeatherSettings: () => void;
}

function WeatherIcon({ code }: { code: number }) {
  if (code === 0) return <Sun className="w-3 h-3 text-[#FFFFFF]" />;
  if (code <= 3) return <Cloud className="w-3 h-3 text-[#FFFFFF]" />;
  if (code <= 48) return <CloudFog className="w-3 h-3 text-[#FFFFFF]" />;
  if (code <= 67 || (code >= 80 && code <= 82))
    return <CloudRain className="w-3 h-3 text-[#FFFFFF]" />;
  if (code <= 77) return <CloudSnow className="w-3 h-3 text-[#FFFFFF]" />;
  return <CloudLightning className="w-3 h-3 text-[#FFFFFF]" />;
}

export const DotMatrixClock: React.FC<DotMatrixClockProps> = ({
  now,
  format,
  onToggleFormat,
  weather,
  weatherLoading,
  tempUnit,
  onOpenWeatherSettings,
}) => {
  let hours = now.getHours();
  const minutes = now.getMinutes();
  const ampm = hours >= 12 ? "PM" : "AM";

  if (format === "12h") {
    hours = hours % 12;
    if (hours === 0) hours = 12;
  }

  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  const chars = [hh[0], hh[1], ":", mm[0], mm[1]];

  const dotPitch = 3.1;
  const charGap = 4.2;
  const circles: Array<{ x: number; y: number; active: boolean }> = [];

  let cursorX = 0;
  chars.forEach((ch) => {
    const pattern = GLYPHS[ch] || GLYPHS["0"];
    const cols = pattern[0].length;
    for (let r = 0; r < pattern.length; r++) {
      for (let c = 0; c < cols; c++) {
        circles.push({
          x: cursorX + c * dotPitch + 1.5,
          y: r * dotPitch + 1.5,
          active: pattern[r][c] === "1",
        });
      }
    }
    cursorX += cols * dotPitch + charGap;
  });

  const totalWidth = cursorX - charGap + 2;
  const totalHeight = 7 * dotPitch + 1;

  const displayTemp = weather
    ? tempUnit === "F"
      ? `${Math.round((weather.tempC * 9) / 5 + 32)}°F`
      : `${weather.tempC}°C`
    : null;

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={onToggleFormat}
        aria-label={`Current time ${hh}:${mm} ${format === "12h" ? ampm : ""}. Tap to switch 12h or 24h format.`}
        title="Tap to toggle 12h / 24h clock"
        className="flex items-end gap-1 rounded-2xl bg-[#171717] border border-[#262626] px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-sm transition-transform active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF]"
      >
        <svg
          viewBox={`0 0 ${totalWidth} ${totalHeight}`}
          className="h-[16px] sm:h-[20px] md:h-[22px] w-auto shrink-0"
          role="img"
          aria-hidden="true"
        >
          {circles.map((dot, idx) => (
            <circle
              key={idx}
              cx={dot.x}
              cy={dot.y}
              r={dot.active ? 1.18 : 0.7}
              fill={dot.active ? "#FFFFFF" : "#262626"}
            />
          ))}
        </svg>
        {format === "12h" && (
          <span className="font-mono-tabular text-[9px] sm:text-[10px] font-semibold tracking-wider text-[#A3A3A3] leading-none pb-0.5">
            {ampm}
          </span>
        )}
      </button>

      {/* Location Weather Pill below Clock */}
      <button
        type="button"
        onClick={onOpenWeatherSettings}
        aria-label="Local weather via location. Tap to refresh or set city."
        className="flex items-center gap-1 rounded-lg bg-[#171717] border border-[#262626] px-2 py-0.5 text-[9.5px] sm:text-[10.5px] font-medium text-[#E5E5E5] hover:border-[#A3A3A3] transition-colors"
      >
        {weatherLoading ? (
          <>
            <Loader2 className="w-2.5 h-2.5 animate-spin text-[#A3A3A3]" />
            <span>Locating...</span>
          </>
        ) : weather ? (
          <>
            <WeatherIcon code={weather.weatherCode} />
            <span className="font-mono-tabular font-semibold text-[#FFFFFF]">
              {displayTemp}
            </span>
            <span className="text-[#A3A3A3] truncate max-w-[68px]">
              · {weather.condition}
            </span>
          </>
        ) : (
          <>
            <MapPin className="w-2.5 h-2.5 text-[#A3A3A3]" />
            <span className="text-[#A3A3A3]">Weather</span>
          </>
        )}
      </button>
    </div>
  );
};
