import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Grid3x3, SwitchCamera, Timer, Zap, ZapOff } from "lucide-react";
import { bridgeToken } from "../../services/bridgeToken";

export const CameraScreen: React.FC<{
  permitted: boolean;
  onGrant: () => void;
  onBack: () => void;
  /** Set when the AI asked for a picture. */
  onCapture?: (dataUrl: string) => void;
}> = ({
  permitted,
  onGrant,
  onBack,
  onCapture,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const pinch = useRef(new Map<number, { x: number; y: number }>());
  const timeout = useRef(0);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [zoom, setZoom] = useState(1);
  const [optical, setOptical] = useState<{ min: number; max: number } | null>(null);
  const [torch, setTorch] = useState<boolean | null>(null);
  const [delay, setDelay] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [grid, setGrid] = useState(false);
  const [last, setLast] = useState("");

  const min = optical?.min ?? 1;
  const max = optical?.max ?? 8;
  // Without a zoom-capable camera the preview and the saved picture are cropped instead.
  const digital = optical ? 1 : zoom;

  useEffect(() => {
    if (!permitted) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    setReady(false);
    navigator.mediaDevices
      ?.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } } })
      .then(async (s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const track = s.getVideoTracks()[0];
        trackRef.current = track;
        const caps: any = track.getCapabilities?.() ?? {};
        setOptical(caps.zoom ? { min: caps.zoom.min, max: caps.zoom.max } : null);
        setZoom(caps.zoom?.min ?? 1);
        setTorch(caps.torch ? false : null);
        videoRef.current!.srcObject = s;
        await videoRef.current!.play();
        setReady(true);
        setMessage("");
      })
      .catch((error) =>
        setMessage(
          error?.name === "NotAllowedError"
            ? "Camera permission was denied. Allow it in Settings > Privacy."
            : "The camera could not start. Close other camera apps and try again."
        )
      );
    return () => {
      cancelled = true;
      window.clearTimeout(timeout.current);
      setCountdown(0);
      stream?.getTracks().forEach((t) => t.stop());
      trackRef.current = null;
    };
  }, [permitted, facing]);

  const applyZoom = (value: number) => {
    const next = Math.max(min, Math.min(max, value));
    setZoom(next);
    if (optical) trackRef.current?.applyConstraints({ advanced: [{ zoom: next } as any] }).catch(() => {});
  };

  const toggleTorch = () => {
    const next = !torch;
    trackRef.current
      ?.applyConstraints({ advanced: [{ torch: next } as any] })
      .then(() => setTorch(next))
      .catch(() => setMessage("Flash is not available on this camera."));
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    const canvas = document.createElement("canvas");
    const w = video.videoWidth / digital;
    const h = video.videoHeight / digital;
    canvas.width = Math.round(w);
    canvas.height = Math.round(h);
    canvas.getContext("2d")!.drawImage(video, (video.videoWidth - w) / 2, (video.videoHeight - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.92);
    const name = `skydive-${Date.now()}.jpg`;
    const saved = window.NativeLauncher?.saveFile?.(url.split(",")[1], name, "image/jpeg") ?? false;
    if (!saved) {
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
    }
    setLast(url);
    setMessage(saved ? "Saved to Downloads" : "");
    if (onCapture) {
      const small = document.createElement("canvas");
      const scale = Math.min(1, 1280 / Math.max(canvas.width, canvas.height));
      small.width = Math.round(canvas.width * scale);
      small.height = Math.round(canvas.height * scale);
      small.getContext("2d")!.drawImage(canvas, 0, 0, small.width, small.height);
      onCapture(small.toDataURL("image/jpeg", 0.85));
    }
  };

  const shoot = (left = delay) => {
    setCountdown(left);
    if (left === 0) return capture();
    timeout.current = window.setTimeout(() => shoot(left - 1), 1000);
  };

  const pinchDistance = () => {
    const [a, b] = [...pinch.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const icon = "w-11 h-11 rounded-full bg-white/10 flex items-center justify-center active:bg-white/25";

  return (
    <div className="flex flex-col h-full bg-black text-white">
      <header className="flex items-center justify-between px-3 py-2 shrink-0">
        <button type="button" onClick={onBack} aria-label="Back" className={icon}><ArrowLeft className="w-5 h-5" /></button>
        <div className="flex gap-2">
          {torch !== null && (
            <button type="button" onClick={toggleTorch} aria-label="Flash" className={icon}>
              {torch ? <Zap className="w-5 h-5" /> : <ZapOff className="w-5 h-5" />}
            </button>
          )}
          <button type="button" onClick={() => setDelay((d) => (d === 0 ? 3 : d === 3 ? 10 : 0))} aria-label="Self timer" className={`${icon} gap-0.5 text-[11px]`}>
            <Timer className="w-4 h-4" />{delay || ""}
          </button>
          <button type="button" onClick={() => setGrid((g) => !g)} aria-label="Grid lines" aria-pressed={grid} className={icon}>
            <Grid3x3 className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div
        className="relative flex-1 min-h-0 overflow-hidden bg-[#111]"
        style={{ touchAction: "none" }}
        onPointerDown={(e) => pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY })}
        onPointerMove={(e) => {
          if (!pinch.current.has(e.pointerId)) return;
          const before = pinch.current.size === 2 ? pinchDistance() : 0;
          pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (before) applyZoom(zoom * (pinchDistance() / before));
        }}
        onPointerUp={(e) => pinch.current.delete(e.pointerId)}
        onPointerCancel={(e) => pinch.current.delete(e.pointerId)}
        onPointerLeave={(e) => pinch.current.delete(e.pointerId)}
      >
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover"
          style={{ transform: `scale(${facing === "user" ? -digital : digital}, ${digital})` }}
        />
        {grid && (
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
            {Array.from({ length: 9 }, (_, i) => <div key={i} className="border border-white/20" />)}
          </div>
        )}
        {countdown > 0 && <div className="absolute inset-0 flex items-center justify-center text-7xl font-light">{countdown}</div>}
        {!permitted && (
          <button type="button" onClick={onGrant} className="absolute inset-0 m-auto h-11 w-48 rounded-full bg-white text-black text-[13px] font-semibold">
            Allow camera
          </button>
        )}
        {message && <p className="absolute top-2 inset-x-4 text-center text-[12px] bg-black/60 rounded-full py-1">{message}</p>}
      </div>

      <div className="shrink-0 px-5 py-3 space-y-3">
        <div className="flex items-center gap-3 text-[12px]">
          <span className="w-9">{zoom.toFixed(1)}×</span>
          <input type="range" aria-label="Zoom" min={min} max={max} step={0.1} value={zoom} onChange={(e) => applyZoom(Number(e.target.value))} className="flex-1 accent-white" />
        </div>
        <div className="flex items-center justify-between">
          <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/10">
            {last && <img src={last} alt="Last photo" className="w-full h-full object-cover" />}
          </div>
          <button type="button" onClick={() => shoot()} disabled={!ready || countdown > 0} aria-label="Take photo" className="w-[72px] h-[72px] rounded-full border-4 border-white p-1 disabled:opacity-40">
            <span className="block w-full h-full rounded-full bg-white active:scale-90 transition-transform" />
          </button>
          <button type="button" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} aria-label="Switch camera" className={icon}>
            <SwitchCamera className="w-5 h-5" />
          </button>
        </div>
        {window.NativeDevice && (
          <button type="button" onClick={() => window.NativeDevice?.openCamera(bridgeToken)} className="w-full text-[12px] text-white/60 underline">
            Video, night mode and more: open the phone's camera
          </button>
        )}
      </div>
    </div>
  );
};
