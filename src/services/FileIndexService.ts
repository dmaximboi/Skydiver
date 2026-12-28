import type {
  IndexedFileCategory,
  IndexedFileMetadata,
  PermittedFolderEntry,
  SkyDiveArtifact,
} from "../types/skydive";

const FILE_INDEX_KEY = "skydive_file_index_v1";
const PERMITTED_FOLDERS_KEY = "skydive_permitted_folders_v1";

// In-memory references to original File / FileSystemFileHandle objects (never duplicated in localStorage)
const liveFileRegistry = new Map<string, File | FileSystemFileHandle>();

export function registerLiveFileHandle(
  fileId: string,
  ref: File | FileSystemFileHandle
): void {
  liveFileRegistry.set(fileId, ref);
}

export function getLiveFileHandle(
  fileId: string
): File | FileSystemFileHandle | undefined {
  return liveFileRegistry.get(fileId);
}

export function clearLiveFileHandles(): void {
  liveFileRegistry.clear();
}

export async function readOriginalFileBytes(fileId: string): Promise<File | null> {
  const ref = liveFileRegistry.get(fileId);
  if (!ref) return null;
  if (ref instanceof File) return ref;
  if (typeof (ref as FileSystemFileHandle).getFile === "function") {
    return (ref as FileSystemFileHandle).getFile();
  }
  return null;
}

export function inferFileCategory(
  extension: string,
  folderPath: string
): IndexedFileCategory {
  const ext = extension.toLowerCase();
  const folder = folderPath.toLowerCase();
  if (folder.includes("download")) return "downloads";
  if (["png", "jpg", "jpeg", "webp", "gif", "svg", "heic"].includes(ext)) {
    return "images";
  }
  if (["mp4", "mkv", "mov", "webm", "avi"].includes(ext)) {
    return "videos";
  }
  if (["mp3", "wav", "ogg", "m4a", "flac"].includes(ext)) {
    return "audio";
  }
  if (["pdf", "docx", "doc", "txt", "md", "xlsx", "csv", "pptx"].includes(ext)) {
    return "documents";
  }
  return "projects";
}

export function inferMimeFromExt(extension: string): string {
  const ext = extension.toLowerCase();
  const map: Record<string, string> = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    csv: "text/csv",
    txt: "text/plain",
    md: "text/markdown",
    html: "text/html",
    css: "text/css",
    js: "application/javascript",
    ts: "application/typescript",
    json: "application/json",
    xml: "application/xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    mp4: "video/mp4",
    mp3: "audio/mpeg",
    wav: "audio/wav",
  };
  return map[ext] || "application/octet-stream";
}

export const INITIAL_PERMITTED_FOLDERS: PermittedFolderEntry[] = [
  {
    id: "fld-downloads",
    label: "Downloads (Android SAF Preview)",
    pathUri: "content://com.android.externalstorage.documents/tree/primary%3ADownloads",
    mode: "android-simulated",
    grantedAt: "Today, 8:30 AM",
    fileCount: 3,
    lastScannedAt: "Today, 9:45 AM",
  },
  {
    id: "fld-documents",
    label: "Documents (Android SAF Preview)",
    pathUri: "content://com.android.externalstorage.documents/tree/primary%3ADocuments",
    mode: "android-simulated",
    grantedAt: "Today, 8:30 AM",
    fileCount: 2,
    lastScannedAt: "Today, 9:45 AM",
  },
  {
    id: "fld-pictures",
    label: "Pictures (Android MediaStore Preview)",
    pathUri: "content://media/external/images/media",
    mode: "android-simulated",
    grantedAt: "Today, 8:30 AM",
    fileCount: 1,
    lastScannedAt: "Today, 9:45 AM",
  },
];

export const INITIAL_INDEXED_FILES: IndexedFileMetadata[] = [
  {
    id: "idx-dl-1",
    name: "Q4_Mobile_Product_Brief.pdf",
    extension: "pdf",
    mimeType: "application/pdf",
    sizeBytes: 1_840_200,
    createdAt: "Today, 9:12 AM",
    updatedAt: "Today, 9:12 AM",
    uri: "content://downloads/Q4_Mobile_Product_Brief.pdf",
    sourceFolder: "Downloads",
    category: "downloads",
    origin: "indexed",
    summaryText:
      "Sample SAF metadata entry. Grant a real device folder via 'Grant Folder Access' to parse live local PDF, DOCX, XLSX, PPTX, or TXT files directly without duplication.",
  },
  {
    id: "idx-dl-2",
    name: "Android_Launcher_Benchmark.csv",
    extension: "csv",
    mimeType: "text/csv",
    sizeBytes: 48_640,
    createdAt: "Yesterday, 6:18 PM",
    updatedAt: "Yesterday, 6:18 PM",
    uri: "content://downloads/Android_Launcher_Benchmark.csv",
    sourceFolder: "Downloads",
    category: "downloads",
    origin: "indexed",
  },
  {
    id: "idx-dl-3",
    name: "Studio_Audio_Recording.mp3",
    extension: "mp3",
    mimeType: "audio/mpeg",
    sizeBytes: 9_420_000,
    createdAt: "Dec 14, 3:05 PM",
    updatedAt: "Dec 14, 3:05 PM",
    uri: "content://downloads/Studio_Audio_Recording.mp3",
    sourceFolder: "Downloads",
    category: "audio",
    origin: "indexed",
  },
  {
    id: "idx-doc-1",
    name: "University_Seminar_Notes.docx",
    extension: "docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    sizeBytes: 620_400,
    createdAt: "Dec 13, 11:40 AM",
    updatedAt: "Dec 13, 11:40 AM",
    uri: "content://documents/University_Seminar_Notes.docx",
    sourceFolder: "Documents",
    category: "documents",
    origin: "indexed",
  },
  {
    id: "idx-doc-2",
    name: "Design_Sprint_Deck.pptx",
    extension: "pptx",
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    sizeBytes: 14_250_000,
    createdAt: "Dec 11, 4:50 PM",
    updatedAt: "Dec 11, 4:50 PM",
    uri: "content://documents/Design_Sprint_Deck.pptx",
    sourceFolder: "Documents",
    category: "documents",
    origin: "indexed",
  },
  {
    id: "idx-img-1",
    name: "Monochrome_Hardware_Shot.png",
    extension: "png",
    mimeType: "image/png",
    sizeBytes: 4_120_000,
    createdAt: "Dec 10, 2:10 PM",
    updatedAt: "Dec 10, 2:10 PM",
    uri: "content://media/external/images/Monochrome_Hardware_Shot.png",
    sourceFolder: "Pictures",
    category: "images",
    origin: "indexed",
  },
];

export function loadIndexedFiles(): IndexedFileMetadata[] {
  try {
    const raw = localStorage.getItem(FILE_INDEX_KEY);
    if (!raw) return INITIAL_INDEXED_FILES;
    const parsed = JSON.parse(raw) as IndexedFileMetadata[];
    return Array.isArray(parsed) ? parsed : INITIAL_INDEXED_FILES;
  } catch {
    return INITIAL_INDEXED_FILES;
  }
}

export function saveIndexedFiles(files: IndexedFileMetadata[]): void {
  try {
    // Only store metadata, never file contents
    localStorage.setItem(FILE_INDEX_KEY, JSON.stringify(files));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadPermittedFolders(): PermittedFolderEntry[] {
  try {
    const raw = localStorage.getItem(PERMITTED_FOLDERS_KEY);
    if (!raw) return INITIAL_PERMITTED_FOLDERS;
    const parsed = JSON.parse(raw) as PermittedFolderEntry[];
    return Array.isArray(parsed) ? parsed : INITIAL_PERMITTED_FOLDERS;
  } catch {
    return INITIAL_PERMITTED_FOLDERS;
  }
}

export function savePermittedFolders(folders: PermittedFolderEntry[]): void {
  try {
    localStorage.setItem(PERMITTED_FOLDERS_KEY, JSON.stringify(folders));
  } catch {
    // Ignore storage quota issues
  }
}

export function mergeArtifactsIntoFileIndex(
  indexed: IndexedFileMetadata[],
  artifacts: SkyDiveArtifact[]
): IndexedFileMetadata[] {
  const nonArtifactFiles = indexed.filter((f) => !f.artifactId);
  const artifactEntries: IndexedFileMetadata[] = artifacts.map((art) => ({
    id: `art-idx-${art.id}`,
    name: art.name,
    extension: art.extension,
    mimeType: art.fileType,
    sizeBytes: art.sizeBytes,
    createdAt: art.createdAt,
    updatedAt: art.updatedAt,
    uri: art.uri,
    sourceFolder: `SkyDive/${art.folder}`,
    category: art.origin === "skydive-ai" ? "ai-generated" : "projects",
    origin: "skydive",
    artifactId: art.id,
  }));
  return [...artifactEntries, ...nonArtifactFiles];
}

export async function indexDirectoryWithFileSystemAccess(
  excludedFolders: string[],
  excludedExtensions: string[]
): Promise<{
  folder: PermittedFolderEntry;
  files: IndexedFileMetadata[];
} | null> {
  const picker = (window as unknown as {
    showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;

  if (typeof picker !== "function") {
    return null;
  }

  const dirHandle = await picker();
  const folderName = dirHandle.name || "Selected Folder";
  const nowLabel = new Date().toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  const indexed: IndexedFileMetadata[] = [];
  const walk = async (
    handle: FileSystemDirectoryHandle,
    relPath: string,
    depth: number
  ) => {
    if (depth > 3 || indexed.length >= 250) return;
    if (
      excludedFolders.some(
        (ex) => ex && relPath.toLowerCase().includes(ex.toLowerCase())
      )
    ) {
      return;
    }

    const entriesFn = (handle as unknown as {
      values?: () => AsyncIterable<FileSystemHandle>;
    }).values;
    if (typeof entriesFn !== "function") return;

    for await (const entry of entriesFn.call(handle)) {
      if (indexed.length >= 250) break;
      if (entry.kind === "directory") {
        await walk(
          entry as FileSystemDirectoryHandle,
          `${relPath}/${entry.name}`,
          depth + 1
        );
      } else if (entry.kind === "file") {
        const fileHandle = entry as FileSystemFileHandle;
        const file = await fileHandle.getFile();
        const dotIdx = file.name.lastIndexOf(".");
        const ext = dotIdx > 0 ? file.name.slice(dotIdx + 1).toLowerCase() : "txt";
        if (excludedExtensions.includes(ext)) continue;

        const fileId = `fs-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        registerLiveFileHandle(fileId, fileHandle);
        indexed.push({
          id: fileId,
          name: file.name,
          extension: ext,
          mimeType: file.type || inferMimeFromExt(ext),
          sizeBytes: file.size,
          createdAt: new Date(file.lastModified).toLocaleDateString(),
          updatedAt: new Date(file.lastModified).toLocaleString([], {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }),
          uri: `fs://${relPath}/${file.name}`,
          sourceFolder: relPath,
          category: inferFileCategory(ext, relPath),
          origin: "external",
          hasLiveHandle: true,
        });
      }
    }
  };

  await walk(dirHandle, folderName, 0);

  return {
    folder: {
      id: `fld-${Date.now()}`,
      label: folderName,
      pathUri: `fs://${folderName}`,
      mode: "fs-access",
      grantedAt: `Today, ${nowLabel}`,
      fileCount: indexed.length,
      lastScannedAt: `Today, ${nowLabel}`,
    },
    files: indexed,
  };
}

export function indexBrowserFileList(
  fileList: FileList,
  excludedFolders: string[],
  excludedExtensions: string[]
): {
  folder: PermittedFolderEntry;
  files: IndexedFileMetadata[];
} {
  const arr = Array.from(fileList).slice(0, 250);
  const firstRel = (arr[0] as File & { webkitRelativePath?: string })?.webkitRelativePath;
  const rootLabel = firstRel ? firstRel.split("/")[0] : "Selected Device Files";
  const nowLabel = new Date().toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  const indexed: IndexedFileMetadata[] = [];

  for (const file of arr) {
    const rel =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
      `${rootLabel}/${file.name}`;
    const folderPart = rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : rootLabel;
    if (
      excludedFolders.some(
        (ex) => ex && folderPart.toLowerCase().includes(ex.toLowerCase())
      )
    ) {
      continue;
    }

    const dotIdx = file.name.lastIndexOf(".");
    const ext = dotIdx > 0 ? file.name.slice(dotIdx + 1).toLowerCase() : "txt";
    if (excludedExtensions.includes(ext)) continue;

    const fileId = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    registerLiveFileHandle(fileId, file);

    indexed.push({
      id: fileId,
      name: file.name,
      extension: ext,
      mimeType: file.type || inferMimeFromExt(ext),
      sizeBytes: file.size,
      createdAt: new Date(file.lastModified).toLocaleDateString(),
      updatedAt: new Date(file.lastModified).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
      uri: `local-picker://${rel}`,
      sourceFolder: folderPart,
      category: inferFileCategory(ext, folderPart),
      origin: "external",
      hasLiveHandle: true,
    });
  }

  return {
    folder: {
      id: `fld-${Date.now()}`,
      label: rootLabel,
      pathUri: `local-picker://${rootLabel}`,
      mode: "browser-picker",
      grantedAt: `Today, ${nowLabel}`,
      fileCount: indexed.length,
      lastScannedAt: `Today, ${nowLabel}`,
    },
    files: indexed,
  };
}
