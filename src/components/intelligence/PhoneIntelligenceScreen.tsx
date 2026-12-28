import React, { useEffect, useState } from "react";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import type {
  FileMonitoringConfig,
  IndexedFileMetadata,
  NewFileDetectionEvent,
  PermittedFolderEntry,
  SkyDiveArtifact,
} from "../../types/skydive";
import {
  summarizeIndexedFile,
  type ProcessingProgress,
} from "../../services/FileProcessingService";
import { FileExplorerTab } from "./FileExplorerTab";
import {
  AwarenessPanel,
  StorageAndMediaPanel,
} from "./StorageAndAwarenessTab";
import { NewsReaderTab } from "./NewsReaderTab";

export type PhoneIntelTab = "explorer" | "awareness" | "storage" | "news";

interface PhoneIntelligenceScreenProps {
  initialTab?: PhoneIntelTab;
  initialQuery?: string;
  initialCategory?: string;
  pendingSummarizeTarget?: { file: IndexedFileMetadata; question?: string } | null;
  onClearPendingSummarize?: () => void;
  indexedFiles: IndexedFileMetadata[];
  artifacts: SkyDiveArtifact[];
  folders: PermittedFolderEntry[];
  monitoringConfig: FileMonitoringConfig;
  newFileEvents: NewFileDetectionEvent[];
  onGrantFolderAccess: () => void;
  onBrowserFilesPicked: (files: FileList) => void;
  onRemoveFolder: (id: string) => void;
  onUpdateMonitoringConfig: (next: FileMonitoringConfig) => void;
  onClearMetadataIndex: () => void;
  onClearSkyDiveCache: () => void;
  onSimulateNewFile: () => void;
  onEventAction: (
    ev: NewFileDetectionEvent,
    action: "summarize" | "open" | "ask" | "dismiss"
  ) => void;
  onSaveFileSummary: (fileId: string, summary: string) => void;
  onOpenArtifactInStudio: (artifactId: string) => void;
  onAskAiAboutFile: (file: IndexedFileMetadata) => void;
  onBack: () => void;
}

const TABS: Array<{ id: PhoneIntelTab; label: string }> = [
  { id: "explorer", label: "File Explorer" },
  { id: "awareness", label: "Awareness" },
  { id: "storage", label: "Storage & Media" },
  { id: "news", label: "News Reader" },
];

export const PhoneIntelligenceScreen: React.FC<PhoneIntelligenceScreenProps> = ({
  initialTab = "explorer",
  initialQuery = "",
  initialCategory = "all",
  pendingSummarizeTarget,
  onClearPendingSummarize,
  indexedFiles,
  artifacts,
  folders,
  monitoringConfig,
  newFileEvents,
  onGrantFolderAccess,
  onBrowserFilesPicked,
  onRemoveFolder,
  onUpdateMonitoringConfig,
  onClearMetadataIndex,
  onClearSkyDiveCache,
  onSimulateNewFile,
  onEventAction,
  onSaveFileSummary,
  onOpenArtifactInStudio,
  onAskAiAboutFile,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<PhoneIntelTab>(initialTab);
  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProcessingProgress | null>(null);
  const [summarizeError, setSummarizeError] = useState<string | null>(null);
  const [consentPrompt, setConsentPrompt] = useState<{
    file: IndexedFileMetadata;
    question?: string;
  } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const executeSummarize = async (
    file: IndexedFileMetadata,
    question?: string
  ) => {
    setSummarizingId(file.id);
    setSummarizeError(null);
    try {
      const res = await summarizeIndexedFile({
        file,
        artifacts,
        question,
        onProgress: setProgress,
      });
      onSaveFileSummary(file.id, res.summary);
      setTimeout(() => setProgress(null), 1200);
    } catch (err) {
      setProgress(null);
      setSummarizeError(
        err instanceof Error ? err.message : "Could not summarize file."
      );
    } finally {
      setSummarizingId(null);
    }
  };

  const handleRequestSummarize = (
    file: IndexedFileMetadata,
    question?: string
  ) => {
    if (!monitoringConfig.cloudAiDisclosureAccepted) {
      setConsentPrompt({ file, question });
      return;
    }
    void executeSummarize(file, question);
  };

  useEffect(() => {
    if (pendingSummarizeTarget) {
      setActiveTab("explorer");
      handleRequestSummarize(
        pendingSummarizeTarget.file,
        pendingSummarizeTarget.question
      );
      onClearPendingSummarize?.();
    }
  }, [pendingSummarizeTarget]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col h-full bg-[#F5F5F5] text-[#171717] relative">
      <header className="flex items-center justify-between px-4 py-3 bg-[#FFFFFF] border-b border-[#E5E5E5] shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home"
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F5F5F5]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <h1 className="text-[15.5px] font-bold tracking-tight">
            Phone Intelligence
          </h1>
          <p className="text-[10.5px] text-[#A3A3A3]">
            Zero-Copy File Awareness · Storage · News
          </p>
        </div>
        <div className="w-9" />
      </header>

      <div className="px-3 py-2 bg-[#FFFFFF] border-b border-[#E5E5E5] flex items-center gap-1.5 overflow-x-auto shrink-0">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === t.id
                ? "bg-[#171717] text-[#FFFFFF]"
                : "bg-[#F5F5F5] text-[#262626] hover:bg-[#E5E5E5]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === "explorer" && (
        <FileExplorerTab
          files={indexedFiles}
          initialQuery={initialQuery}
          initialCategory={initialCategory}
          summarizingFileId={summarizingId}
          progress={progress}
          summarizeError={summarizeError}
          onOpenArtifact={onOpenArtifactInStudio}
          onRequestSummarize={handleRequestSummarize}
          onAskAiAboutFile={onAskAiAboutFile}
        />
      )}

      {activeTab === "awareness" && (
        <AwarenessPanel
          folders={folders}
          config={monitoringConfig}
          newFileEvents={newFileEvents}
          onGrantFolderAccess={onGrantFolderAccess}
          onBrowserFilesPicked={onBrowserFilesPicked}
          onRemoveFolder={onRemoveFolder}
          onUpdateConfig={onUpdateMonitoringConfig}
          onClearMetadataIndex={onClearMetadataIndex}
          onSimulateNewFile={onSimulateNewFile}
          onEventAction={onEventAction}
        />
      )}

      {activeTab === "storage" && (
        <StorageAndMediaPanel
          files={indexedFiles}
          onClearSkyDiveCache={onClearSkyDiveCache}
        />
      )}

      {activeTab === "news" && (
        <NewsReaderTab initialCategory={initialQuery} />
      )}

      {/* Explicit Cloud AI Privacy Disclosure Modal */}
      {consentPrompt && (
        <div
          className="absolute inset-0 z-50 bg-[#000000]/60 flex items-end md:items-center justify-center p-3"
          onClick={() => setConsentPrompt(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] rounded-3xl bg-[#FFFFFF] border border-[#E5E5E5] p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-[#171717] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-[15px] font-bold">
                  Cloud AI Document Disclosure
                </h2>
                <p className="text-[12px] text-[#262626] mt-1 leading-relaxed">
                  Text is extracted locally from the original file{" "}
                  <strong>{consentPrompt.file.name}</strong> without duplicating the file. Proceeding sends only the extracted text excerpt to the Gemini server endpoint for summarization.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConsentPrompt(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#E5E5E5] text-[#171717] text-[12.5px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = consentPrompt;
                  onUpdateMonitoringConfig({
                    ...monitoringConfig,
                    cloudAiDisclosureAccepted: true,
                  });
                  setConsentPrompt(null);
                  void executeSummarize(target.file, target.question);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#171717] text-[#FFFFFF] text-[12.5px] font-semibold"
              >
                Extract & Summarize
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
