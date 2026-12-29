import React, { useRef } from "react";
import { ArrowLeft, Check, RotateCcw } from "lucide-react";
import type {
  LauncherLayoutId,
  SkyDiveSettings,
  WallpaperFramingSettings,
  WallpaperId,
} from "../../types/skydive";
import {
  DEFAULT_WALLPAPER_FRAMING,
  WALLPAPER_OPTIONS,
  saveCustomWallpaper,
} from "../../services/skydiveStore";
import { MonoSwitch } from "../ui/MonoSwitch";

interface ThemeScreenProps {
  settings: SkyDiveSettings;
  onUpdate: (next: SkyDiveSettings) => void;
  onBack: () => void;
}

export const ThemeScreen: React.FC<ThemeScreenProps> = ({
  settings,
  onUpdate,
  onBack,
}) => {
  const activeLayout: LauncherLayoutId = settings.launcherLayout ?? "minimal";
  const activeWp =
    WALLPAPER_OPTIONS.find((w) => w.id === settings.wallpaperId) ??
    WALLPAPER_OPTIONS[0];
  const framing: WallpaperFramingSettings = {
    fit: settings.wallpaperFraming?.fit ?? DEFAULT_WALLPAPER_FRAMING.fit,
    zoom: settings.wallpaperFraming?.zoom ?? DEFAULT_WALLPAPER_FRAMING.zoom,
    posX: settings.wallpaperFraming?.posX ?? DEFAULT_WALLPAPER_FRAMING.posX,
    posY: settings.wallpaperFraming?.posY ?? DEFAULT_WALLPAPER_FRAMING.posY,
  };

  const dragStart = useRef<{
    x: number;
    y: number;
    posX: number;
    posY: number;
  } | null>(null);

  const selectWallpaper = (id: WallpaperId) => {
    onUpdate({
      ...settings,
      wallpaperFraming: { ...DEFAULT_WALLPAPER_FRAMING },
      wallpaperId: id,
    });
  };

  const selectLayout = (layout: LauncherLayoutId) => {
    onUpdate({
      ...settings,
      launcherLayout: layout,
    });
  };

  const updateFraming = (patch: Partial<WallpaperFramingSettings>) => {
    onUpdate({
      ...settings,
      wallpaperFraming: {
        ...framing,
        ...patch,
      },
    });
  };

  const previewUrl =
    activeWp.imageUrl || "/assets/aistudio/image_1cbc76e9.png";

  const handlePreviewPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      posX: framing.posX,
      posY: framing.posY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - dragStart.current.x) / rect.width) * 100;
    const dy = ((e.clientY - dragStart.current.y) / rect.height) * 100;
    const nextX = Math.max(0, Math.min(100, Math.round(dragStart.current.posX - dx)));
    const nextY = Math.max(0, Math.min(100, Math.round(dragStart.current.posY - dy)));
    updateFraming({ posX: nextX, posY: nextY });
  };

  const handlePreviewPointerUp = () => {
    dragStart.current = null;
  };

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717]">
      <header className="flex items-center justify-between px-4 py-3 bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home"
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F5F5F5]"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="text-center">
          <h1 className="text-[15.5px] font-bold tracking-tight">
            Theme &amp; Wallpapers
          </h1>
          <p className="text-[11px] text-[#A3A3A3]">
            Launcher layout, backdrop &amp; framing
          </p>
        </div>
        <div className="w-9" />
      </header>

      <div className="flex-1 overflow-y-auto p-4 skydive-scroll">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Unified Launcher Experience + Options Surface */}
          <section className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden">
            <div className="p-4 space-y-2.5">
              <h2 className="text-[13px] font-bold text-[#171717]">
                Launcher Experience
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => selectLayout("minimal")}
                  className={`rounded-xl overflow-hidden border text-left transition-all ${
                    activeLayout === "minimal"
                      ? "border-[#000000] ring-1 ring-[#000000]"
                      : "border-[#E5E5E5] hover:border-[#171717]"
                  }`}
                >
                  <div className="relative h-24 w-full bg-[#111111] p-2.5 flex flex-col justify-between">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="h-2 w-8 rounded-full bg-[#FFFFFF]/90" />
                        <div className="h-1.5 w-12 rounded-full bg-[#A3A3A3]/70 mt-1" />
                      </div>
                      <div className="h-2.5 w-5 rounded-full border border-[#FFFFFF]/30" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full border border-[#FFFFFF]/80" />
                        <span className="h-1 w-7 rounded-full bg-[#FFFFFF]/80" />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FFFFFF]" />
                        <span className="h-1 w-10 rounded-full bg-[#FFFFFF]" />
                      </div>
                    </div>
                    <div className="h-3 rounded bg-[#FFFFFF]/12 w-full" />
                    {activeLayout === "minimal" && (
                      <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#FFFFFF] text-[#000000] flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                  <div className="p-2 bg-[#FFFFFF]">
                    <p className="text-[12px] font-bold text-[#171717] truncate">
                      Minimal Focus
                    </p>
                    <p className="text-[10.5px] text-[#A3A3A3] truncate">
                      Keypad, AI card &amp; TipTap notes
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => selectLayout("classic")}
                  className={`rounded-xl overflow-hidden border text-left transition-all ${
                    activeLayout === "classic"
                      ? "border-[#000000] ring-1 ring-[#000000]"
                      : "border-[#E5E5E5] hover:border-[#171717]"
                  }`}
                >
                  <div className="relative h-24 w-full flex overflow-hidden">
                    <div className="w-[67%] h-full bg-[#F5F5F5] p-2 flex flex-col justify-between">
                      <div className="h-3.5 w-full rounded bg-[#171717]" />
                      <div className="grid grid-cols-2 gap-1">
                        <div className="h-4 rounded bg-[#E5E5E5]" />
                        <div className="h-4 rounded bg-[#E5E5E5]" />
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#FFFFFF] border border-[#E5E5E5]" />
                    </div>
                    <div className="w-px h-full bg-[#A3A3A3]" />
                    <div className="flex-1 h-full bg-[#171717] p-1.5 flex flex-col justify-between">
                      <div className="h-2.5 w-full rounded bg-[#262626]" />
                      <div className="h-6 w-full rounded bg-[#262626]" />
                      <div className="h-3 w-full rounded bg-[#FFFFFF]/15" />
                    </div>
                    {activeLayout === "classic" && (
                      <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#000000] text-[#FFFFFF] flex items-center justify-center border border-[#FFFFFF]/40">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                  <div className="p-2 bg-[#FFFFFF]">
                    <p className="text-[12px] font-bold text-[#171717] truncate">
                      Classic Split
                    </p>
                    <p className="text-[10.5px] text-[#A3A3A3] truncate">
                      Split grid &amp; interactive eyes
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Wallpaper Framing Controls (Fix Zoom / Crop / Drag Pan) */}
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[13px] font-bold text-[#171717]">
                    Wallpaper Framing
                  </h2>
                  <p className="text-[11px] text-[#A3A3A3]">
                    Drag preview or adjust zoom &amp; fit so images never over-zoom
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => updateFraming({ ...DEFAULT_WALLPAPER_FRAMING })}
                  className="px-2.5 py-1 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] hover:bg-[#E5E5E5] text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-4 items-center">
                {/* Interactive Drag-to-Pan Live Preview */}
                <div
                  onPointerDown={handlePreviewPointerDown}
                  onPointerMove={handlePreviewPointerMove}
                  onPointerUp={handlePreviewPointerUp}
                  onPointerCancel={handlePreviewPointerUp}
                  className="relative h-44 sm:h-48 w-full rounded-xl overflow-hidden bg-[#111111] border border-[#E5E5E5] cursor-grab active:cursor-grabbing select-none touch-none"
                >
                  <img
                    src={previewUrl}
                    alt={activeWp.name}
                    draggable={false}
                    style={{
                      objectFit: framing.fit,
                      objectPosition: `${framing.posX}% ${framing.posY}%`,
                      transform: `scale(${framing.zoom})`,
                      transformOrigin: `${framing.posX}% ${framing.posY}%`,
                    }}
                    className={`w-full h-full pointer-events-none ${
                      settings.monochromeWallpaper ? "grayscale" : ""
                    }`}
                  />
                  <div className="pointer-events-none absolute bottom-1.5 inset-x-2 text-center text-[10px] text-[#FFFFFF]/85 bg-[#000000]/55 rounded py-0.5 font-mono-tabular">
                    {framing.fit === "contain" ? "Fit" : "Fill"} ·{" "}
                    {framing.zoom.toFixed(2)}×
                  </div>
                </div>

                {/* Framing Controls */}
                <div className="space-y-3">
                  <div className="flex rounded-lg bg-[#F5F5F5] p-0.5 border border-[#E5E5E5]">
                    {(
                      [
                        { id: "contain", label: "Fit Full Image" },
                        { id: "cover", label: "Fill Screen" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateFraming({ fit: m.id, zoom: 1 })}
                        className={`flex-1 py-1.5 px-2 rounded-md text-[11.5px] font-semibold transition-colors ${
                          framing.fit === m.id
                            ? "bg-[#171717] text-[#FFFFFF]"
                            : "text-[#262626]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div>
                    <div className="flex justify-between text-[12px] font-medium mb-1">
                      <span>Zoom</span>
                      <span className="font-mono-tabular text-[#A3A3A3]">
                        {framing.zoom.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={2.4}
                      step={0.05}
                      value={framing.zoom}
                      onChange={(e) =>
                        updateFraming({ zoom: Number(e.target.value) })
                      }
                      className="w-full accent-[#171717]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[12px] font-medium mb-1">
                      <span>Horizontal Pan</span>
                      <span className="font-mono-tabular text-[#A3A3A3]">
                        {framing.posX}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={framing.posX}
                      onChange={(e) =>
                        updateFraming({ posX: Number(e.target.value) })
                      }
                      className="w-full accent-[#171717]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[12px] font-medium mb-1">
                      <span>Vertical Pan</span>
                      <span className="font-mono-tabular text-[#A3A3A3]">
                        {framing.posY}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={framing.posY}
                      onChange={(e) =>
                        updateFraming({ posY: Number(e.target.value) })
                      }
                      className="w-full accent-[#171717]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Blended Toggles */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-semibold">Corner Dot Matrix</p>
                <p className="text-[11px] text-[#A3A3A3]">
                  Diagonal halftone dots integrated into wallpaper
                </p>
              </div>
              <MonoSwitch
                checked={settings.showDots}
                onChange={(next) => onUpdate({ ...settings, showDots: next })}
                ariaLabel="Toggle Corner Dot Matrix"
              />
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-semibold">
                  Monochrome Wallpaper Filter
                </p>
                <p className="text-[11px] text-[#A3A3A3]">
                  Keep photo wallpapers strictly black &amp; white
                </p>
              </div>
              <MonoSwitch
                checked={settings.monochromeWallpaper}
                onChange={(next) =>
                  onUpdate({
                    ...settings,
                    monochromeWallpaper: next,
                  })
                }
                ariaLabel="Toggle Monochrome Wallpaper Filter"
              />
            </div>
          </section>

          {/* Wallpaper Gallery Grid */}
          <section className="space-y-2.5">
            <h2 className="text-[13px] font-bold text-[#171717] px-1">
              Wallpaper Collection ({WALLPAPER_OPTIONS.length})
            </h2>
            <label className="block w-full text-center py-3 rounded-2xl bg-[#171717] text-white text-[13px] font-semibold">
              Use my own photo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  saveCustomWallpaper(file)
                    .then(() => selectWallpaper("custom"))
                    .catch(() => window.alert("That picture could not be used. Try another one."));
                }}
              />
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {WALLPAPER_OPTIONS.map((wp) => {
                const selected = settings.wallpaperId === wp.id;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => selectWallpaper(wp.id)}
                    className={`group rounded-2xl overflow-hidden border text-left transition-all bg-[#FFFFFF] ${
                      selected
                        ? "border-[#000000] ring-2 ring-[#000000]"
                        : "border-[#E5E5E5] hover:border-[#171717]"
                    }`}
                  >
                    <div className="relative h-24 w-full overflow-hidden bg-[#171717]">
                      {wp.imageUrl ? (
                        <img
                          src={wp.imageUrl}
                          alt={wp.name}
                          className={`w-full h-full object-cover ${
                            settings.monochromeWallpaper ? "grayscale" : ""
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex relative">
                          <div className="w-[67%] h-full bg-[#F5F5F5]" />
                          <div className="w-px h-full bg-[#A3A3A3]" />
                          <div className="flex-1 h-full bg-[#171717]" />
                        </div>
                      )}

                      {selected && (
                        <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#000000] text-[#FFFFFF] flex items-center justify-center border border-[#FFFFFF]/40">
                          <Check className="w-3 h-3 stroke-[2.5]" />
                        </div>
                      )}
                    </div>

                    <div className="p-2">
                      <p className="text-[12px] font-bold text-[#171717] truncate">
                        {wp.name}
                      </p>
                      <p className="text-[10px] text-[#A3A3A3] truncate mt-0.5">
                        {wp.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
