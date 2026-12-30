import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Pin, Plus, Search, Trash2, Check, Edit3, Sparkles, CheckSquare, Mic, Square } from "lucide-react";
import type { SkyDiveNote } from "../../types/skydive";
import { downscaleImage, saveImage } from "../../services/blobStore";
import { StoredImage } from "../common/StoredImage";
import { isNativeVoice, startSpeechCapture, type SpeechRecognitionHandle } from "../../services/speechManager";

interface NotesScreenProps {
  notes: SkyDiveNote[];
  microphonePermitted: boolean;
  onEnableMicrophone: () => void;
  onBack: () => void;
  onAddNote: (note: Omit<SkyDiveNote, "id" | "updatedAt">) => void;
  onUpdateNote: (id: string, updates: Partial<SkyDiveNote>) => void;
  onDeleteNote: (id: string) => void;
  onSendToAI?: (note: SkyDiveNote) => void;
  onConvertToTask?: (note: SkyDiveNote) => void;
}

export const NotesScreen: React.FC<NotesScreenProps> = ({
  notes,
  microphonePermitted,
  onEnableMicrophone,
  onBack,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onSendToAI,
  onConvertToTask,
}) => {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  const [imageDraft, setImageDraft] = useState<string[]>([]);
  const addPictures = async (files: FileList | null) => {
    for (const file of Array.from(files ?? [])) {
      const id = await saveImage(await downscaleImage(file));
      setImageDraft((prev) => [...prev, id]);
    }
  };

  const [titleDraft, setTitleDraft] = useState("");
  const [contentDraft, setContentDraft] = useState("");
  const [categoryDraft, setCategoryDraft] = useState("Personal");
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTranscriptRef = useRef("");
  const voiceRecognitionRef = useRef<SpeechRecognitionHandle | null>(null);

  useEffect(() => () => {
    if (voiceRecorderRef.current?.state === "recording") voiceRecorderRef.current.stop();
    voiceRecognitionRef.current?.stop();
    voiceStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const startVoiceNote = async () => {
    if (!microphonePermitted) {
      setVoiceStatus("Enable Microphone in Settings > Privacy before recording a voice note.");
      onEnableMicrophone();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceStatus("Audio recording is not supported in this device WebView.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      voiceChunksRef.current = [];
      voiceTranscriptRef.current = "";
      const recorder = new MediaRecorder(stream);
      voiceRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) voiceChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const mime = recorder.mimeType || "audio/webm";
        const blob = new Blob(voiceChunksRef.current, { type: mime });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === "string" ? reader.result : "";
          const base64 = dataUrl.split(",")[1] || "";
          const extension = mime.includes("mp4") ? "m4a" : "webm";
          const fileName = "SkyDive-Voice-Note-" + new Date().toISOString().replace(/[:.]/g, "-") + "." + extension;
          const saved = base64 ? (window.NativeLauncher?.saveFile?.(base64, fileName, mime) ?? false) : false;
          if (!saved && dataUrl) {
            const link = document.createElement("a");
            link.href = dataUrl;
            link.download = fileName;
            link.click();
          }
          const transcript = voiceTranscriptRef.current.trim();
          onAddNote({
            title: "Voice note · " + new Date().toLocaleString(),
            content: (transcript ? "Transcript:\n" + transcript + "\n\n" : "Transcript unavailable on this device.\n\n") +
              "Audio file: " + fileName + (saved ? " (saved to Downloads)" : " (download requested)"),
            category: "Voice Notes",
            pinned: false,
            source: "voice",
          });
          setVoiceStatus(saved ? "Voice note and transcript saved. You can send the transcript to AI from Notes." : "Voice note recorded; the browser download flow was used.");
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((track) => track.stop());
        voiceStreamRef.current = null;
      };
      recorder.start(500);
      voiceRecognitionRef.current = isNativeVoice() ? null : startSpeechCapture({
        onTranscript: (transcript) => { voiceTranscriptRef.current = transcript; },
        onError: (message) => setVoiceStatus("Audio is recording. Transcript unavailable: " + message),
        onEnd: () => undefined,
      });
      setIsRecordingVoice(true);
      setVoiceStatus("Recording locally. Speak clearly, then tap Stop to save.");
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      setVoiceStatus(name === "NotAllowedError" ? "Microphone permission was denied. Allow it in Android settings and retry." : "Could not start microphone recording.");
    }
  };

  const stopVoiceNote = () => {
    voiceRecognitionRef.current?.stop();
    voiceRecognitionRef.current = null;
    if (voiceRecorderRef.current?.state === "recording") voiceRecorderRef.current.stop();
    setIsRecordingVoice(false);
  };

  const categories = useMemo(() => {
    const set = new Set(["All", ...notes.map((n) => n.category || "Personal")]);
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...notes]
      .sort((a, b) => Number(b.pinned) - Number(a.pinned))
      .filter((n) => {
        if (categoryFilter !== "All" && n.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q)
        );
      });
  }, [notes, query, categoryFilter]);

  const startNew = () => {
    setEditingId(null);
    setTitleDraft("");
    setContentDraft("");
    setCategoryDraft("Personal");
    setImageDraft([]);
    setIsComposing(true);
  };

  const startEdit = (note: SkyDiveNote) => {
    setEditingId(note.id);
    setTitleDraft(note.title);
    setContentDraft(note.content);
    setCategoryDraft(note.category);
    setImageDraft(note.images ?? []);
    setIsComposing(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleDraft.trim() && !contentDraft.trim() && !imageDraft.length) return;
    if (editingId) {
      onUpdateNote(editingId, {
        title: titleDraft.trim() || "Untitled Note",
        content: contentDraft.trim(),
        images: imageDraft,
        category: categoryDraft.trim() || "Personal",
        updatedAt: "Just now",
      });
    } else {
      onAddNote({
        title: titleDraft.trim() || "Untitled Note",
        content: contentDraft.trim(),
        category: categoryDraft.trim() || "Personal",
        images: imageDraft,
        pinned: false,
        source: "manual",
      });
    }
    setIsComposing(false);
    setEditingId(null);
  };

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717]">
      {/* Header */}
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
          <h1 className="text-[16px] font-bold tracking-tight">Notes</h1>
          <p className="text-[11px] text-[#A3A3A3] font-mono-tabular">
            {notes.length} saved
          </p>
        </div>
        <button
          type="button"
          onClick={isRecordingVoice ? stopVoiceNote : startVoiceNote}
          aria-label={isRecordingVoice ? "Stop voice note" : "Record voice note"}
          className="w-10 h-10 rounded-full border border-[#E5E5E5] bg-white text-[#171717] flex items-center justify-center"
        >
          {isRecordingVoice ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={startNew}
          aria-label="Create note"
          className="w-10 h-10 rounded-full bg-[#171717] text-[#FFFFFF] flex items-center justify-center hover:bg-[#000000]"
        >
          <Plus className="w-4 h-4" />
        </button>
      </header>

      {voiceStatus && !isComposing && (
        <p role="status" className="px-4 pt-3 text-[11px] text-[#525252]">{voiceStatus}</p>
      )}

      {isComposing ? (
        <form onSubmit={handleSave} className="flex-1 flex flex-col p-4 gap-3 overflow-y-auto">
          <input
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            placeholder="Note title..."
            className="w-full rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] px-3.5 py-2.5 text-[15px] font-semibold focus:outline-none focus:border-[#171717]"
          />
          <input
            type="text"
            value={categoryDraft}
            onChange={(e) => setCategoryDraft(e.target.value)}
            placeholder="Folder / Category (e.g. Personal, Shopping, Work)"
            className="w-full rounded-xl bg-[#FFFFFF] border border-[#E5E5E5] px-3.5 py-2 text-[12.5px] focus:outline-none focus:border-[#171717]"
          />
          <textarea
            value={contentDraft}
            onChange={(e) => setContentDraft(e.target.value)}
            placeholder="Write your note, voice memo, or list..."
            rows={10}
            className="flex-1 w-full rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-3.5 text-[13.5px] leading-relaxed resize-none focus:outline-none focus:border-[#171717]"
          />
          <div className="flex flex-wrap items-center gap-2">
            {imageDraft.map((id) => (
              <button
                key={id}
                type="button"
                aria-label="Remove picture"
                onClick={() => setImageDraft((prev) => prev.filter((x) => x !== id))}
                className="relative"
              >
                <StoredImage id={id} className="w-16 h-16 rounded-xl object-cover" />
                <span className="absolute top-0 right-0 bg-black/70 text-white text-[11px] w-5 h-5 rounded-full">×</span>
              </button>
            ))}
            <label className="h-16 px-4 rounded-xl border border-dashed border-[#A3A3A3] flex items-center text-[12.5px] font-medium">
              + Picture
              <input type="file" accept="image/*" multiple hidden onChange={(e) => addPictures(e.target.files)} />
            </label>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsComposing(false)}
              className="flex-1 py-2.5 rounded-xl bg-[#E5E5E5] text-[#171717] text-[13px] font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[13px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              Save Note
            </button>
          </div>
        </form>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-4 pb-2 space-y-2.5 shrink-0">
            <div className="flex items-center gap-2 rounded-full bg-[#FFFFFF] border border-[#E5E5E5] px-3.5 py-2">
              <Search className="w-4 h-4 text-[#A3A3A3]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search notes..."
                className="flex-1 bg-transparent text-[13px] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                    categoryFilter === cat
                      ? "bg-[#171717] text-[#FFFFFF]"
                      : "bg-[#FFFFFF] border border-[#E5E5E5] text-[#262626]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-6 skydive-scroll">
            {filteredNotes.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] p-6 text-center text-[13px] text-[#A3A3A3]">
                No matching notes found.
              </div>
            ) : (
              <div className="rounded-2xl bg-[#FFFFFF] border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden">
                {filteredNotes.map((note) => (
                  <div key={note.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-[14px] font-bold text-[#171717] truncate">
                          {note.title}
                        </h2>
                        <p className="text-[11px] text-[#A3A3A3] mt-0.5">
                          {note.category} · {note.source.toUpperCase()} · {note.updatedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {onSendToAI && (
                          <button
                            type="button"
                            onClick={() => onSendToAI(note)}
                            title="Send to AI"
                            aria-label="Send note to AI"
                            className="w-8 h-8 rounded-full text-[#262626] hover:bg-[#F5F5F5] flex items-center justify-center"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onConvertToTask && (
                          <button
                            type="button"
                            onClick={() => onConvertToTask(note)}
                            title="Create Task from note"
                            aria-label="Create task from note"
                            className="w-8 h-8 rounded-full text-[#262626] hover:bg-[#F5F5F5] flex items-center justify-center"
                          >
                            <CheckSquare className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onUpdateNote(note.id, { pinned: !note.pinned })}
                          aria-label={note.pinned ? "Unpin note" : "Pin note"}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                            note.pinned
                              ? "bg-[#171717] text-[#FFFFFF]"
                              : "text-[#A3A3A3] hover:bg-[#F5F5F5]"
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(note)}
                          aria-label="Edit note"
                          className="w-8 h-8 rounded-full text-[#262626] hover:bg-[#F5F5F5] flex items-center justify-center"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          aria-label="Delete note"
                          className="w-8 h-8 rounded-full text-[#A3A3A3] hover:text-[#000000] hover:bg-[#F5F5F5] flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {note.images && note.images.length > 0 && (
                      <div className="flex gap-2 overflow-x-auto">
                        {note.images.map((id) => (
                          <StoredImage key={id} id={id} className="h-32 rounded-xl object-cover" />
                        ))}
                      </div>
                    )}
                    <p className="text-[12.5px] text-[#262626] whitespace-pre-line leading-relaxed">
                      {note.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
