import React, { useEffect, useRef, useState } from "react";
import { MessageSquare, Mic, X } from "lucide-react";
import { speakSkyDiveResponse, startSpeechCapture, stopSpeaking, type SpeechRecognitionHandle } from "../services/speechManager";
import { ThinkingWords } from "./common/ThinkingWords";

type Phase = "listening" | "thinking" | "speaking" | "paused";

/** Talk and hear the answer without opening the chat. It keeps listening until you stay quiet. */
export const VoiceMode: React.FC<{
  rate: number;
  volume: number;
  ask: (text: string) => Promise<string>;
  onOpenChat: () => void;
  onClose: () => void;
}> = ({ rate, volume, ask, onOpenChat, onClose }) => {
  const [phase, setPhase] = useState<Phase>("paused");
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const mic = useRef<SpeechRecognitionHandle | null>(null);
  // Bumped to abandon the current turn when the user interrupts or leaves.
  const turn = useRef(0);
  const askRef = useRef(ask);
  askRef.current = ask;

  const listen = () => {
    const mine = ++turn.current;
    let text = "";
    let done = false;
    stopSpeaking();
    setHeard("");
    setPhase("listening");
    mic.current = startSpeechCapture({
      onTranscript: (t) => {
        if (mine !== turn.current) return;
        text = t;
        setHeard(t);
      },
      onError: (message) => {
        if (mine !== turn.current) return;
        done = true;
        setReply(message);
        setPhase("paused");
      },
      onEnd: async () => {
        if (mine !== turn.current || done) return;
        done = true;
        if (!text.trim()) return setPhase("paused");
        setPhase("thinking");
        setReply("");
        const answer = await askRef.current(text.trim());
        if (mine !== turn.current) return;
        setReply(answer);
        setPhase("speaking");
        speakSkyDiveResponse(answer, { enabled: true, rate, volume }, () => {
          if (mine === turn.current) listen();
        });
      },
    });
  };

  const stop = () => {
    turn.current++;
    mic.current?.stop();
    stopSpeaking();
  };

  useEffect(() => {
    listen();
    return stop;
  }, []);

  return (
    <div className="absolute inset-0 z-[70] bg-[#0A0A0A] text-white flex flex-col items-center justify-between p-6">
      <div className="w-full flex justify-between">
        <button type="button" onClick={onOpenChat} aria-label="Open chat" className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center">
          <MessageSquare className="w-5 h-5" />
        </button>
        <button type="button" onClick={onClose} aria-label="Close voice mode" className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-6 min-h-0 w-full">
        <button
          type="button"
          onClick={() => {
            if (phase === "listening") {
              stop();
              setPhase("paused");
            } else listen();
          }}
          aria-label={phase === "listening" ? "Pause listening" : "Start listening"}
          className={`w-36 h-36 rounded-full flex items-center justify-center shrink-0 transition-transform ${
            phase === "listening" ? "bg-white text-black scale-105 animate-pulse" : "bg-white/10"
          }`}
        >
          <Mic className="w-10 h-10" />
        </button>
        <p className="text-[13px] text-[#A3A3A3] h-5">
          {phase === "thinking" ? <ThinkingWords /> : phase === "listening" ? "Listening" : phase === "speaking" ? "Tap to interrupt" : "Tap to talk"}
        </p>
        <div className="w-full max-w-md overflow-y-auto text-center space-y-3 skydive-scroll">
          {heard && <p className="text-[15px] text-[#A3A3A3]">{heard}</p>}
          {reply && <p className="text-[17px] leading-relaxed whitespace-pre-wrap">{reply}</p>}
        </div>
      </div>
      <div className="h-11" />
    </div>
  );
};
