import { bridgeToken } from "./bridgeToken";
export interface SpeechRecognitionHandle {
  stop: () => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface NativeVoice {
  listen: (token: string, id: string) => void;
  speak: (token: string, text: string, rate: number, id: string) => void;
  stop: (token: string) => void;
}

type VoiceHandler = (event: string, data: string) => void;

declare global {
  interface Window {
    NativeVoice?: NativeVoice;
    __skydiveVoice?: (event: string, id: string, base64: string) => void;
  }
}

const handlers = new Map<string, VoiceHandler>();
let nextId = 0;

function register(handler: VoiceHandler): string {
  const id = `v${Date.now()}_${nextId++}`;
  handlers.set(id, handler);
  window.__skydiveVoice = (event, target, base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    handlers.get(target)?.(event, new TextDecoder().decode(bytes));
    if (event !== "partial") handlers.delete(target);
  };
  return id;
}

export function isNativeVoice(): boolean {
  return Boolean(window.NativeVoice);
}

export function isSpeechRecognitionSupported(): boolean {
  if (isNativeVoice()) return true;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startSpeechCapture(callbacks: {
  onTranscript: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): SpeechRecognitionHandle | null {
  const native = window.NativeVoice;
  if (native) {
    const id = register((event, data) => {
      if (event === "error") callbacks.onError(data);
      else if (data) callbacks.onTranscript(data);
      if (event !== "partial") callbacks.onEnd();
    });
    native.listen(bridgeToken, id);
    return {
      stop: () => {
        handlers.delete(id);
        native.stop(bridgeToken);
        callbacks.onEnd();
      },
    };
  }
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Recognition) {
    callbacks.onError(
      "Browser speech recognition is unavailable here. Type your command or test in Chrome/Edge."
    );
    callbacks.onEnd();
    return null;
  }

  const recognition = new Recognition();
  recognition.lang = "en-US";
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let transcript = "";
    for (let i = 0; i < event.results.length; i++) {
      transcript += event.results[i][0]?.transcript || "";
    }
    callbacks.onTranscript(transcript.trim());
  };

  recognition.onerror = (event) => {
    if (event.error === "not-allowed") {
      callbacks.onError("Microphone permission denied.");
    } else if (event.error !== "aborted") {
      callbacks.onError(`Voice capture error: ${event.error}`);
    }
  };

  recognition.onend = () => {
    callbacks.onEnd();
  };

  recognition.start();
  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore already-stopped errors
      }
    },
  };
}

export function speakSkyDiveResponse(
  text: string,
  options: { enabled: boolean; rate?: number; volume?: number },
  onEnd?: () => void
): void {
  if (options.enabled && window.NativeVoice) {
    const id = register(() => onEnd?.());
    window.NativeVoice.speak(bridgeToken, text, options.rate ?? 1, id);
    return;
  }
  if (!options.enabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = options.rate ?? 1.0;
    utterance.volume = options.volume ?? 0.9;
    utterance.pitch = 1.0;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis failures
  }
}

export function stopSpeaking(): void {
  if (window.NativeVoice) {
    handlers.clear();
    window.NativeVoice.stop(bridgeToken);
    return;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
