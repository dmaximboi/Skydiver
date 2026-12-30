import React from "react";
import { Download, Flag, X } from "lucide-react";
import { saveFile } from "../services/saveFile";
import { useImage } from "../services/blobStore";

/** A chat picture full screen, with save and report. */
export const ImageViewer: React.FC<{ id: string; onClose: () => void; onReport?: () => void }> = ({ id, onClose, onReport }) => {
  const url = useImage(id);
  const button = "px-4 py-2.5 rounded-full bg-white/10 text-white text-[13px] font-semibold inline-flex items-center gap-1.5";
  return (
    <div className="fixed inset-0 z-[88] bg-black flex flex-col">
      <div className="flex justify-end p-3">
        <button type="button" onClick={onClose} aria-label="Close picture" className={button}><X className="w-4 h-4" /></button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center px-3">
        {url && <img src={url} alt="" className="max-w-full max-h-full rounded-xl" />}
      </div>
      <div className="flex justify-center gap-3 p-4">
        <button type="button" disabled={!url} onClick={() => saveFile(url!, `skydive-${id}.${url!.startsWith("data:image/png") ? "png" : "jpg"}`)} className={button}>
          <Download className="w-4 h-4" /> Save
        </button>
        {onReport && (
          <button type="button" onClick={onReport} className={button}><Flag className="w-4 h-4" /> Report</button>
        )}
      </div>
    </div>
  );
};
