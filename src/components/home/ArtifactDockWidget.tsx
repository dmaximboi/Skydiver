import React from "react";
import {
  ArrowUpRight,
  Code2,
  FileText,
  Presentation,
  Table2,
} from "lucide-react";
import type { SkyDiveArtifact } from "../../types/skydive";

interface ArtifactDockWidgetProps {
  visible: boolean;
  artifacts: SkyDiveArtifact[];
  compact?: boolean;
  onOpenStudio: () => void;
  onSelectArtifact: (artifactId: string) => void;
}

function getArtifactIcon(artifact: SkyDiveArtifact) {
  if (artifact.category === "spreadsheet") return Table2;
  if (artifact.category === "presentation") return Presentation;
  if (artifact.category === "document") return FileText;
  return Code2;
}

export const ArtifactDockWidget: React.FC<ArtifactDockWidgetProps> = ({
  visible,
  artifacts,
  compact = false,
  onOpenStudio,
  onSelectArtifact,
}) => {
  return (
    <div
      aria-hidden={!visible}
      className={`w-full rounded-[22px] bg-[#171717] text-[#FFFFFF] flex flex-col overflow-hidden transition-all duration-300 ease-out ${
        visible
          ? "flex-1 min-h-0 mt-2 opacity-100 translate-y-0 border border-[#262626] shadow-[0_6px_18px_rgba(0,0,0,0.18)]"
          : "flex-[0_0_0px] h-0 min-h-0 mt-0 opacity-0 translate-y-2 border-0 shadow-none pointer-events-none"
      }`}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between border-b border-[#262626] shrink-0 ${
          compact ? "px-2.5 py-1.5" : "px-3 py-2"
        }`}
      >
        <button
          type="button"
          onClick={onOpenStudio}
          tabIndex={visible ? 0 : -1}
          className="flex items-center gap-1.5 min-w-0 text-left focus:outline-none group"
        >
          <Code2 className="w-3.5 h-3.5 text-[#FFFFFF] stroke-[1.9] shrink-0" />
          <span className="text-[11.5px] md:text-[12.5px] font-semibold tracking-tight text-[#FFFFFF] truncate group-hover:underline">
            Artifact Studio
          </span>
          <span className="font-mono-tabular text-[10.5px] text-[#A3A3A3] shrink-0">
            · {artifacts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenStudio}
          tabIndex={visible ? 0 : -1}
          aria-label="Open Artifact Studio"
          className="px-2 py-0.5 rounded-full bg-[#FFFFFF] text-[#171717] text-[10px] font-semibold inline-flex items-center gap-0.5 hover:bg-[#E5E5E5] transition-colors shrink-0 whitespace-nowrap"
        >
          <span>Open</span>
          <ArrowUpRight className="w-3 h-3" />
        </button>
      </div>

      {/* Recent Artifacts List */}
      <div className="flex-1 min-h-0 overflow-y-auto skydive-scroll skydive-scroll-dark divide-y divide-[#262626]">
        {artifacts.length === 0 ? (
          <button
            type="button"
            onClick={onOpenStudio}
            tabIndex={visible ? 0 : -1}
            className="w-full h-full px-3 py-4 text-center text-[11px] text-[#A3A3A3] hover:text-[#FFFFFF] transition-colors"
          >
            Tap to create your first file
          </button>
        ) : (
          artifacts.slice(0, 6).map((item) => {
            const Icon = getArtifactIcon(item);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectArtifact(item.id)}
                tabIndex={visible ? 0 : -1}
                className={`w-full flex items-center gap-2 text-left hover:bg-[#262626]/65 transition-colors ${
                  compact ? "px-2.5 py-1.5" : "px-3 py-1.5 md:py-2"
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-[#E5E5E5] shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] md:text-[12px] font-medium text-[#FFFFFF] truncate">
                    {item.name}
                  </p>
                  <p className="text-[9.5px] md:text-[10px] text-[#A3A3A3] truncate font-mono-tabular">
                    {item.folder} · .{item.extension.toUpperCase()}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
