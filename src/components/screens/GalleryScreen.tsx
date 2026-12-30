import React, { useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Search, Share2, Upload, X } from "lucide-react";
import { hasDevice, requestPermission } from "../../services/device";
import type { SkyDivePhoto } from "../../types/skydive";

interface GalleryScreenProps {
  photos: SkyDivePhoto[];
  initialQuery?: string;
  onBack: () => void;
}

export const GalleryScreen: React.FC<GalleryScreenProps> = ({
  photos,
  initialQuery = "",
  onBack,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [imported, setImported] = useState<SkyDivePhoto[]>([]);
  const galleryPhotos = useMemo(() => [...imported, ...photos], [imported, photos]);
  const pickerRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<SkyDivePhoto | null>(null);

  const importPhotos = (files: FileList | null) => {
    if (!files?.length) return;
    const added = Array.from(files).filter((file) => file.type.startsWith("image/")).map((file, index) => ({
      id: "local-" + Date.now() + "-" + index,
      title: file.name,
      dateLabel: new Date(file.lastModified).toLocaleString(),
      category: file.type.split("/")[1]?.toUpperCase() || "Image",
      resolution: "Device image",
      cameraMeta: (file.size / 1024 / 1024).toFixed(2) + " MB",
      dataUrl: URL.createObjectURL(file),
    }));
    setImported((current) => [...added, ...current]);
  };
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return galleryPhotos;
    return galleryPhotos.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.dateLabel.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [galleryPhotos, query]);

  const handleShare = async (photo: SkyDivePhoto) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: photo.title,
          text: `${photo.title} (${photo.dateLabel}) via Gallery`,
        });
        setShareFeedback("Shared via system share sheet.");
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    setShareFeedback(`Prepared Android ACTION_SEND share intent for "${photo.title}".`);
    setTimeout(() => setShareFeedback(null), 2600);
  };

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717]">
      <header className="flex items-center justify-between px-4 py-3 bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home"
          className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#F5F5F5]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <h1 className="text-[16px] font-bold tracking-tight">Gallery</h1>
          <p className="text-[11px] text-[#A3A3A3] font-mono-tabular">
            {filtered.length} photos
          </p>
        </div>
        <div className="flex items-center">
          <input ref={pickerRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => importPhotos(event.target.files)} />
          <button type="button" onClick={() => pickerRef.current?.click()} aria-label="Choose photos from device" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#F5F5F5]">
            <Upload className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="p-4 pb-2 shrink-0">
        <div className="flex items-center gap-2 rounded-full bg-[#FFFFFF] border border-[#E5E5E5] px-3.5 py-2">
          <Search className="w-4 h-4 text-[#A3A3A3]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, category, or 'yesterday'..."
            className="flex-1 bg-transparent text-[13px] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="text-[#A3A3A3] hover:text-[#171717]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {selected ? (
        <div className="flex-1 flex flex-col p-4 pt-2 gap-3 overflow-y-auto">
          <div className="rounded-2xl overflow-hidden bg-[#171717] border border-[#262626]">
            <img
              src={selected.dataUrl}
              alt={selected.title}
              className="w-full aspect-[4/3] object-cover"
            />
          </div>
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-bold">{selected.title}</h2>
                <p className="text-[12px] text-[#A3A3A3]">
                  {selected.dateLabel} · {selected.category}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-3 py-1.5 rounded-xl bg-[#F5F5F5] text-[12px] font-semibold"
              >
                Grid
              </button>
            </div>
            <p className="font-mono-tabular text-[11px] text-[#262626]">
              {selected.resolution} · {selected.cameraMeta}
            </p>
            <button
              type="button"
              onClick={() => handleShare(selected)}
              className="w-full mt-2 py-2.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-[#000000]"
            >
              <Share2 className="w-4 h-4" />
              Share via Android Intent
            </button>
            {shareFeedback && (
              <p className="text-[11.5px] text-[#262626] flex items-center gap-1.5 pt-1">
                <Check className="w-3.5 h-3.5" />
                {shareFeedback}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 pb-6 skydive-scroll">
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-6 text-center space-y-2">
              <p className="text-[13px] font-semibold text-[#262626]">{query ? "No matching photos found." : "Your gallery is empty."}</p>
              <p className="text-[11px] text-[#737373]">{window.NativeLauncher?.isPlayBuild?.() ? "Pick the photos you want to see here." : "Allow photo access to see your phone's gallery here, or pick a few photos."}</p>
              {hasDevice() && !window.NativeLauncher?.isPlayBuild?.() && <button type="button" onClick={() => requestPermission("photos")} className="mx-auto block px-4 py-2 rounded-full bg-[#171717] text-white text-[12px] font-semibold">Allow access to phone photos</button>}
              <button type="button" onClick={() => pickerRef.current?.click()} className="mx-auto px-4 py-2 rounded-full border border-[#D4D4D4] text-[12px] font-semibold">Pick photos</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {filtered.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setSelected(photo)}
                  className="group rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] overflow-hidden text-left hover:border-[#171717] transition-all"
                >
                  <div className="aspect-[4/3] bg-[#171717] overflow-hidden">
                    <img
                      src={photo.dataUrl}
                      loading="lazy"
                      alt={photo.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                  </div>
                  <div className="p-2.5">
                    <p className="text-[12.5px] font-semibold truncate">
                      {photo.title}
                    </p>
                    <p className="text-[10.5px] text-[#A3A3A3] truncate mt-0.5">
                      {photo.dateLabel}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
