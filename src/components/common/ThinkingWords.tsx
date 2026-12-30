import React, { useEffect, useState } from "react";

const WORDS = ["Thinking", "Tinkering", "Dreaming", "Triangulating", "Pondering", "Connecting dots", "Brewing", "Polishing"];

export const ThinkingWords: React.FC<{ status?: string }> = ({ status }) => {
  const [step, setStep] = useState(() => Math.floor(Math.random() * WORDS.length));
  useEffect(() => {
    const timer = window.setInterval(() => setStep((s) => s + 1), 1800);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <span role="status" className="inline-flex items-center gap-2">
      <span className="inline-flex gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="skydive-dot w-1.5 h-1.5 rounded-full bg-current" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </span>
      <span>{status || WORDS[step % WORDS.length]}…</span>
    </span>
  );
};
