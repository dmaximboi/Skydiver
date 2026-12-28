import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import type { SkyDiveArtifact } from "../../types/skydive";
import { parseTextToDocumentData } from "../../services/DocumentCreationService";
import { parseContentToSpreadsheetData } from "../../services/SpreadsheetCreationService";
import { parseContentToPresentationData } from "../../services/PresentationCreationService";
import { MonoSwitch } from "../ui/MonoSwitch";

interface LivePreviewPaneProps {
  artifact: SkyDiveArtifact;
  allArtifacts: SkyDiveArtifact[];
}

export const LivePreviewPane: React.FC<LivePreviewPaneProps> = ({
  artifact,
  allArtifacts,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [mobileWidth, setMobileWidth] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    setSlideIdx(0);
    setRuntimeError(null);
  }, [artifact.id]);

  useEffect(() => {
    const onMsg = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { type?: string; message?: string } | null;
      if (data?.type === "skydive-preview-error" && data.message) {
        setRuntimeError(data.message);
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const combinedWebSrcDoc = useMemo(() => {
    if (artifact.category !== "web" && artifact.extension !== "js") return "";

    const folderFiles = allArtifacts.filter((a) => a.folder === artifact.folder);
    const htmlFile =
      artifact.extension === "html"
        ? artifact
        : folderFiles.find((f) => f.extension === "html");
    const cssFiles = folderFiles.filter((f) => f.extension === "css");
    const jsFiles = folderFiles.filter((f) => f.extension === "js");

    const baseHtml =
      htmlFile?.content ||
      `<!doctype html><html><head><meta charset="UTF-8"/></head><body><div style="padding:20px;font-family:sans-serif">Previewing ${artifact.name}</div></body></html>`;

    const cssBlock = cssFiles.map((f) => `<style>${f.content}</style>`).join("\n");
    const errorHook = `<script>
window.addEventListener("error", function(e) {
  window.parent.postMessage({ type: "skydive-preview-error", message: e.message || "Script error" }, "*");
});
</script>`;
    const jsBlock = jsFiles
      .map((f) => `<script>\ntry {\n${f.content}\n} catch (err) { window.parent.postMessage({ type: "skydive-preview-error", message: err && err.message ? err.message : String(err) }, "*"); }\n</script>`)
      .join("\n");

    let doc = baseHtml;
    if (doc.includes("</head>")) {
      doc = doc.replace("</head>", `${cssBlock}\n${errorHook}\n</head>`);
    } else {
      doc = `${cssBlock}\n${errorHook}\n${doc}`;
    }

    if (doc.includes("</body>")) {
      doc = doc.replace("</body>", `${jsBlock}\n</body>`);
    } else {
      doc = `${doc}\n${jsBlock}`;
    }
    return doc;
  }, [allArtifacts, artifact]);

  if (artifact.category === "web" || artifact.extension === "js") {
    return (
      <div className="flex flex-col h-full min-h-0 bg-[#F5F5F5]">
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
          <span className="text-[11px] font-semibold text-[#262626]">
            Sandboxed Live Preview · {artifact.folder}
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#262626]">
                Mobile
              </span>
              <MonoSwitch
                size="sm"
                checked={mobileWidth}
                onChange={setMobileWidth}
                ariaLabel="Toggle Mobile Preview Width"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setRuntimeError(null);
                setRefreshNonce((n) => n + 1);
              }}
              className="px-2 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto p-3 flex justify-center">
          <iframe
            key={`${artifact.id}-${refreshNonce}`}
            ref={iframeRef}
            title={`Preview ${artifact.name}`}
            sandbox="allow-scripts"
            srcDoc={combinedWebSrcDoc}
            className={`h-full bg-[#FFFFFF] border border-[#E5E5E5] rounded-xl shadow-sm transition-all ${
              mobileWidth ? "w-[360px] max-w-full" : "w-full"
            }`}
          />
        </div>

        {runtimeError && (
          <div className="px-3 py-2 bg-[#171717] text-[#FFFFFF] text-[11.5px] font-mono-tabular border-t border-[#262626] shrink-0">
            Preview Error: {runtimeError}
          </div>
        )}
      </div>
    );
  }

  if (artifact.category === "spreadsheet") {
    const sheetData =
      artifact.structuredData?.kind === "spreadsheet"
        ? artifact.structuredData
        : parseContentToSpreadsheetData(artifact.content);
    const activeSheet = sheetData.sheets[0] || { name: "Sheet1", rows: [] };

    return (
      <div className="flex flex-col h-full min-h-0 bg-[#FFFFFF]">
        <div className="px-3 py-2 bg-[#F5F5F5] border-b border-[#E5E5E5] flex items-center justify-between text-[11.5px] font-semibold shrink-0">
          <span>Spreadsheet Preview · {activeSheet.name}</span>
          <span className="font-mono-tabular text-[#A3A3A3]">
            {activeSheet.rows.length} rows
          </span>
        </div>
        <div className="flex-1 min-h-0 overflow-auto p-3 skydive-scroll">
          <table className="w-full border-collapse text-[12px]">
            <tbody>
              {activeSheet.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={
                    rIdx === 0
                      ? "bg-[#171717] text-[#FFFFFF] font-semibold"
                      : "border-b border-[#E5E5E5] hover:bg-[#F5F5F5]"
                  }
                >
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-3 py-2 border border-[#E5E5E5] ${
                        typeof cell === "number" ? "font-mono-tabular text-right" : ""
                      }`}
                    >
                      {String(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (artifact.category === "presentation") {
    const deck =
      artifact.structuredData?.kind === "presentation"
        ? artifact.structuredData
        : parseContentToPresentationData(artifact.name, artifact.content);
    const safeIdx = Math.min(slideIdx, Math.max(0, deck.slides.length - 1));
    const currentSlide = deck.slides[safeIdx];

    return (
      <div className="flex flex-col h-full min-h-0 bg-[#F5F5F5]">
        <div className="px-3 py-2 bg-[#FFFFFF] border-b border-[#E5E5E5] flex items-center justify-between shrink-0">
          <span className="text-[11.5px] font-semibold truncate">
            Deck Preview · {deck.title}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={safeIdx <= 0}
              onClick={() => setSlideIdx((s) => Math.max(0, s - 1))}
              className="w-7 h-7 rounded-lg border border-[#E5E5E5] bg-[#FFFFFF] flex items-center justify-center disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-tabular text-[11px] font-semibold">
              {safeIdx + 1} / {deck.slides.length}
            </span>
            <button
              type="button"
              disabled={safeIdx >= deck.slides.length - 1}
              onClick={() => setSlideIdx((s) => Math.min(deck.slides.length - 1, s + 1))}
              className="w-7 h-7 rounded-lg border border-[#E5E5E5] bg-[#FFFFFF] flex items-center justify-center disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 flex items-center justify-center">
          {currentSlide && (
            <div className="w-full max-w-[540px] aspect-[16/9] rounded-2xl bg-[#FFFFFF] border border-[#171717] p-6 flex flex-col justify-between shadow-sm">
              <div>
                <div className="w-10 h-1 bg-[#171717] mb-3" />
                <h3 className="text-[18px] font-bold text-[#171717] leading-snug">
                  {currentSlide.title}
                </h3>
                <ul className="mt-3 space-y-1.5 text-[13px] text-[#262626]">
                  {currentSlide.bullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[#171717] font-bold">·</span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center justify-between text-[10.5px] text-[#A3A3A3] pt-2 border-t border-[#E5E5E5]">
                <span>{deck.title}</span>
                <span className="font-mono-tabular">
                  Slide {safeIdx + 1}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Document / Text / Data preview
  const docData =
    artifact.structuredData?.kind === "document"
      ? artifact.structuredData
      : parseTextToDocumentData(artifact.name, artifact.content);

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#F5F5F5]">
      <div className="px-3 py-2 bg-[#FFFFFF] border-b border-[#E5E5E5] flex items-center justify-between text-[11.5px] font-semibold shrink-0">
        <span>Document Preview · .{artifact.extension.toUpperCase()}</span>
        <span className="font-mono-tabular text-[#A3A3A3]">
          {docData.sections.length} section{docData.sections.length === 1 ? "" : "s"}
        </span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-4 skydive-scroll">
        <article className="max-w-[660px] mx-auto rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-6 space-y-4">
          <div className="border-b border-[#171717] pb-3">
            <h2 className="text-[20px] font-bold text-[#171717]">{docData.title}</h2>
            {docData.subtitle && (
              <p className="text-[12.5px] text-[#A3A3A3] mt-1">{docData.subtitle}</p>
            )}
          </div>

          {docData.sections.map((sec, idx) => (
            <section key={idx} className="space-y-1.5">
              {sec.heading && (
                <h3 className="text-[14.5px] font-bold text-[#171717]">
                  {sec.heading}
                </h3>
              )}
              <p className="text-[13px] text-[#262626] whitespace-pre-wrap leading-relaxed">
                {sec.body}
              </p>
            </section>
          ))}
        </article>
      </div>
    </div>
  );
};
