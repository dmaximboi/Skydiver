import type { IndexedFileMetadata } from "../types/skydive";

export interface StorageOverviewSnapshot {
  browserQuotaBytes: number | null;
  browserUsageBytes: number | null;
  skydiveLocalBytes: number;
  skydiveBreakdown: Array<{ label: string; bytes: number }>;
  indexedExternalBytes: number;
  largeFiles: IndexedFileMetadata[];
  downloadsFiles: IndexedFileMetadata[];
  deviceMemoryGb: number | null;
  jsHeapUsedBytes: number | null;
  jsHeapLimitBytes: number | null;
  recommendations: string[];
}

export async function gatherStorageOverview(
  indexedFiles: IndexedFileMetadata[]
): Promise<StorageOverviewSnapshot> {
  let browserQuotaBytes: number | null = null;
  let browserUsageBytes: number | null = null;

  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      browserQuotaBytes = typeof est.quota === "number" ? est.quota : null;
      browserUsageBytes = typeof est.usage === "number" ? est.usage : null;
    } catch {
      // Ignore browser storage API errors
    }
  }

  const keyLabels: Array<{ key: string; label: string }> = [
    { key: "skydive_artifacts_v1", label: "Artifact Studio Files" },
    { key: "skydive_conversations_v1", label: "AI Conversations" },
    { key: "skydive_notes_v1", label: "SkyDive Notes" },
    { key: "skydive_tasks_v1", label: "SkyDive Tasks" },
    { key: "skydive_file_index_v1", label: "Metadata Index Cache" },
    { key: "skydive_settings_v2", label: "Settings & Theme" },
  ];

  const skydiveBreakdown = keyLabels.map(({ key, label }) => {
    const val = localStorage.getItem(key) || "";
    return {
      label,
      bytes: new Blob([val]).size,
    };
  });

  const skydiveLocalBytes = skydiveBreakdown.reduce((acc, item) => acc + item.bytes, 0);

  const indexedExternalBytes = indexedFiles
    .filter((f) => f.origin !== "skydive")
    .reduce((sum, f) => sum + f.sizeBytes, 0);

  const largeFiles = [...indexedFiles]
    .filter((f) => f.sizeBytes >= 500_000)
    .sort((a, b) => b.sizeBytes - a.sizeBytes)
    .slice(0, 8);

  const downloadsFiles = indexedFiles.filter((f) => f.category === "downloads");

  const navWithMem = navigator as Navigator & { deviceMemory?: number };
  const deviceMemoryGb =
    typeof navWithMem.deviceMemory === "number" ? navWithMem.deviceMemory : null;

  const perfWithMem = performance as Performance & {
    memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
  };
  const jsHeapUsedBytes = perfWithMem.memory?.usedJSHeapSize ?? null;
  const jsHeapLimitBytes = perfWithMem.memory?.jsHeapSizeLimit ?? null;

  const recommendations: string[] = [];
  if (largeFiles.length > 0) {
    recommendations.push(
      `Review ${largeFiles.length} indexed file${largeFiles.length > 1 ? "s" : ""} over 500 KB (largest: ${largeFiles[0].name}).`
    );
  }
  if (downloadsFiles.length > 0) {
    recommendations.push(
      `Downloads folder currently tracks ${downloadsFiles.length} item${downloadsFiles.length > 1 ? "s" : ""}.`
    );
  }
  const indexCache = skydiveBreakdown.find((b) => b.label === "Metadata Index Cache");
  if (indexCache && indexCache.bytes > 20_000) {
    recommendations.push("Clear SkyDive Metadata & Cache to reclaim local browser storage.");
  }
  if (recommendations.length === 0) {
    recommendations.push("SkyDive workspace storage is lightweight and within optimal bounds.");
  }

  return {
    browserQuotaBytes,
    browserUsageBytes,
    skydiveLocalBytes,
    skydiveBreakdown,
    indexedExternalBytes,
    largeFiles,
    downloadsFiles,
    deviceMemoryGb,
    jsHeapUsedBytes,
    jsHeapLimitBytes,
    recommendations,
  };
}
