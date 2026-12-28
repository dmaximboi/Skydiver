// Tool definitions and system prompt for the launcher assistant.
export const SKYDIVE_TOOLS = [
  {
    type: "function" as const,
    name: "create_note",
    description:
      "Create and save a note inside SkyDive Notes. Use when the user asks to save information, create a shopping list, or jot down a note.",
    parameters: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Short descriptive title for the note.",
        },
        content: {
          type: "string",
          description: "Full body text of the note.",
        },
        pinned: {
          type: "boolean",
          description: "Whether to pin the note at the top.",
        },
      },
      required: ["title", "content"],
    },
  },
  {
    type: "function" as const,
    name: "create_task",
    description:
      "Create a task or reminder inside SkyDive Task Manager.",
    parameters: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Clear actionable task title.",
        },
        description: {
          type: "string",
          description: "Optional details about the task.",
        },
        dueLabel: {
          type: "string",
          description: "Human-readable reminder/due time such as 'Tomorrow 9:00 AM' or 'Today 5:00 PM'.",
        },
      },
      required: ["title"],
    },
  },
  {
    type: "function" as const,
    name: "complete_task",
    description: "Mark an existing task in SkyDive Tasks as completed by title match.",
    parameters: {
      type: "object",
      properties: {
        titleQuery: {
          type: "string",
          description: "Partial or full title of the task to mark complete.",
        },
      },
      required: ["titleQuery"],
    },
  },
  {
    type: "function" as const,
    name: "open_app",
    description:
      "Open a SkyDive section or third-party app shortcut (gallery, notes, conversations, tasks, call, message, settings, gmail, calendar, location, playstore).",
    parameters: {
      type: "object",
      properties: {
        target: {
          type: "string",
          description:
            "One of: gallery, notes, conversations, tasks, call, message, settings, gmail, calendar, location, playstore",
        },
      },
      required: ["target"],
    },
  },
  {
    type: "function" as const,
    name: "open_camera",
    description: "Launch the device camera interface (checks camera permission first).",
    parameters: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          description: "Camera mode: photo or video.",
        },
      },
    },
  },
  {
    type: "function" as const,
    name: "search_gallery",
    description: "Open SkyDive Gallery filtered by a keyword or date query (e.g. yesterday, architecture, portrait).",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search term or date keyword to filter gallery photos.",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "draft_message",
    description: "Open SkyDive Message composer with a pre-filled recipient and/or message draft.",
    parameters: {
      type: "object",
      properties: {
        recipient: {
          type: "string",
          description: "Contact name or phone number.",
        },
        body: {
          type: "string",
          description: "Drafted message text.",
        },
      },
      required: ["body"],
    },
  },
  {
    type: "function" as const,
    name: "call_contact",
    description: "Open SkyDive Call screen or initiate a call prompt for a contact.",
    parameters: {
      type: "object",
      properties: {
        contactName: {
          type: "string",
          description: "Name or phone number of the person to call.",
        },
      },
      required: ["contactName"],
    },
  },
  {
    type: "function" as const,
    name: "play_music",
    description: "Resume or play recent music tracks in SkyDive Media Player.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Track name, mood, or 'yesterday' for recently played music.",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "search_web",
    description: "Trigger a web search query using the user's configured search bar.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search query string.",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "create_document",
    description:
      "Create and save a formatted document (DOCX, PDF, TXT, MD, or HTML) in SkyDive Artifact Studio.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Document title or filename." },
        format: {
          type: "string",
          description: "One of: docx, pdf, txt, md, html",
        },
        folder: { type: "string", description: "Optional project folder name." },
        subtitle: { type: "string", description: "Optional subtitle or metadata line." },
        content: {
          type: "string",
          description: "Full well-structured document body (use Markdown headings # / ## for sections).",
        },
      },
      required: ["title", "format", "content"],
    },
  },
  {
    type: "function" as const,
    name: "create_spreadsheet",
    description:
      "Create a real spreadsheet file (XLSX or CSV) in SkyDive Artifact Studio.",
    parameters: {
      type: "object",
      properties: {
        fileName: { type: "string", description: "Spreadsheet filename (e.g. Budget_2026.xlsx)." },
        format: { type: "string", description: "Either xlsx or csv." },
        folder: { type: "string", description: "Optional folder name." },
        sheetName: { type: "string", description: "Primary worksheet name." },
        csvRows: {
          type: "string",
          description: "Comma-separated table rows with header row on line 1.",
        },
      },
      required: ["fileName", "format", "csvRows"],
    },
  },
  {
    type: "function" as const,
    name: "create_presentation",
    description:
      "Create a real PowerPoint presentation (PPTX) in SkyDive Artifact Studio.",
    parameters: {
      type: "object",
      properties: {
        fileName: { type: "string", description: "Presentation filename (e.g. Roadmap.pptx)." },
        title: { type: "string", description: "Cover slide title." },
        subtitle: { type: "string", description: "Optional cover subtitle." },
        folder: { type: "string", description: "Optional folder name." },
        slidesMarkdown: {
          type: "string",
          description:
            "Slides separated by --- lines. Each slide starts with # Slide Title followed by - bullet lines.",
        },
      },
      required: ["fileName", "title", "slidesMarkdown"],
    },
  },
  {
    type: "function" as const,
    name: "create_web_project",
    description:
      "Create a multi-file HTML/CSS/JS web project folder inside SkyDive Artifact Studio and open it for live preview.",
    parameters: {
      type: "object",
      properties: {
        projectName: { type: "string", description: "Project folder name." },
        html: { type: "string", description: "Complete index.html content." },
        css: { type: "string", description: "Complete styles.css content." },
        js: { type: "string", description: "Complete app.js content." },
      },
      required: ["projectName", "html", "css", "js"],
    },
  },
  {
    type: "function" as const,
    name: "create_file",
    description:
      "Create any single file (HTML, CSS, JS, TS, JSON, XML, MD, TXT) in SkyDive Artifact Studio.",
    parameters: {
      type: "object",
      properties: {
        fileName: { type: "string", description: "File name including extension." },
        folder: { type: "string", description: "Project folder name." },
        content: { type: "string", description: "File source content." },
      },
      required: ["fileName", "content"],
    },
  },
  {
    type: "function" as const,
    name: "read_file",
    description: "Read metadata and content summary of an existing Artifact Studio file.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename or skydive:// URI." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "edit_file",
    description:
      "Make a targeted update to an existing Artifact Studio file and record an undo snapshot.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Target filename or URI." },
        newContent: { type: "string", description: "Updated full file content." },
        changeSummary: { type: "string", description: "Short summary of what changed." },
      },
      required: ["fileNameOrUri", "newContent", "changeSummary"],
    },
  },
  {
    type: "function" as const,
    name: "list_files",
    description: "Open Artifact Studio or list workspace files filtered by folder.",
    parameters: {
      type: "object",
      properties: {
        folder: { type: "string", description: "Optional folder filter." },
      },
    },
  },
  {
    type: "function" as const,
    name: "rename_file",
    description: "Rename an existing file in SkyDive Artifact Studio.",
    parameters: {
      type: "object",
      properties: {
        currentNameOrUri: { type: "string", description: "Current filename." },
        newName: { type: "string", description: "New filename with extension." },
      },
      required: ["currentNameOrUri", "newName"],
    },
  },
  {
    type: "function" as const,
    name: "preview_file",
    description: "Open an artifact in SkyDive Artifact Studio preview mode.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename to preview." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "open_in_editor",
    description: "Open an artifact in the integrated Monaco Code Editor.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename to open in Monaco editor." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "export_file",
    description: "Export and download an artifact file (DOCX, PDF, XLSX, PPTX, HTML, etc.).",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename to export." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "share_file",
    description: "Trigger Android/Web share sheet for an Artifact Studio file.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename to share." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "search_files",
    description: "Open SkyDive File Explorer filtered by search query or category (downloads, documents, images, videos, audio, projects, ai-generated).",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Filename or keyword query." },
        category: { type: "string", description: "Optional category filter." },
      },
    },
  },
  {
    type: "function" as const,
    name: "summarize_file",
    description: "Open Phone Intelligence to summarize a permitted document after user consent.",
    parameters: {
      type: "object",
      properties: {
        fileNameOrUri: { type: "string", description: "Filename to summarize." },
        question: { type: "string", description: "Optional specific question about the file." },
      },
      required: ["fileNameOrUri"],
    },
  },
  {
    type: "function" as const,
    name: "get_storage_overview",
    description: "Open Phone Intelligence Storage & Memory Overview.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function" as const,
    name: "list_new_files",
    description: "Open Phone Intelligence File Awareness & New Files monitor.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function" as const,
    name: "read_news",
    description: "Open the monochrome SkyDive News Reader.",
    parameters: {
      type: "object",
      properties: {
        category: { type: "string", description: "Optional feed: world, tech, science." },
      },
    },
  },
  {
    type: "function" as const,
    name: "switch_theme_layout",
    description: "Switch the SkyDive home launcher experience between 'minimal' (dark glass list + AI card + Quick Notes + built-in keypad) and 'classic' (67/33 split grid with interactive eyes).",
    parameters: {
      type: "object",
      properties: {
        layout: {
          type: "string",
          description: "Either 'minimal' or 'classic'.",
        },
      },
      required: ["layout"],
    },
  },
  {
    type: "function" as const,
    name: "change_wallpaper",
    description: "Change the active SkyDive wallpaper theme.",
    parameters: {
      type: "object",
      properties: {
        wallpaperId: {
          type: "string",
          description: "One of: dot-split, art-deco, organic-plaster, marble-shards, london-ink, paper-waves, sand-ripples, still-lake, solitary-tree, storm-grass.",
        },
      },
      required: ["wallpaperId"],
    },
  },
  {
    type: "function" as const,
    name: "adjust_wallpaper_framing",
    description: "Fix wallpaper zoom, fit mode, or pan position (horizontal/vertical).",
    parameters: {
      type: "object",
      properties: {
        fit: { type: "string", description: "Either 'cover' (fill screen) or 'contain' (show full image without cropping)." },
        zoom: { type: "number", description: "Zoom scale from 0.75 to 2.5 (1.0 is default)." },
        posX: { type: "number", description: "Horizontal focus percent 0 to 100 (50 is center)." },
        posY: { type: "number", description: "Vertical focus percent 0 to 100 (50 is center)." },
      },
    },
  },
  {
    type: "function" as const,
    name: "adjust_keypad_layout",
    description: "Resize the built-in BlackBerry-style launcher keypad height, row spacing, key gap, bottom padding, or label font size.",
    parameters: {
      type: "object",
      properties: {
        keyHeightPx: { type: "number", description: "Key height in px (32 to 60)." },
        rowSpacingPx: { type: "number", description: "Vertical spacing between rows in px (0 to 14)." },
        keySpacingPx: { type: "number", description: "Horizontal gap between keys in px (0 to 8)." },
        bottomPaddingPx: { type: "number", description: "Bottom spacing below keypad in px (4 to 48)." },
        fontSizePx: { type: "number", description: "Key label font size in px (15 to 26)." },
      },
    },
  },
  {
    type: "function" as const,
    name: "write_quick_note",
    description: "Write, replace, or append content inside the live Quick Notes TipTap scratchpad.",
    parameters: {
      type: "object",
      properties: {
        content: { type: "string", description: "Text or simple HTML/Markdown to place in Quick Notes." },
        mode: { type: "string", description: "Either 'append' or 'replace' (default append)." },
      },
      required: ["content"],
    },
  },
  {
    type: "function" as const,
    name: "navigate_screen",
    description: "Navigate directly to any SkyDive launcher screen or settings tab.",
    parameters: {
      type: "object",
      properties: {
        screen: {
          type: "string",
          description: "One of: home, conversations, notes, tasks, gallery, call, message, settings, themeUI, camera, appDrawer, artifactStudio, phoneIntelligence.",
        },
        settingsTab: {
          type: "string",
          description: "Optional tab when screen is 'settings': general, appearance, keyboard, ai, voice, permissions, about.",
        },
      },
      required: ["screen"],
    },
  },
  {
    type: "function" as const,
    name: "clear_notifications",
    description: "Clear all unread/read notifications in the launcher.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function" as const,
    name: "toggle_setting",
    description: "Update a SkyDive toggle setting such as corner dots, monochrome filter, voice TTS, clock format, or temperature unit.",
    parameters: {
      type: "object",
      properties: {
        key: {
          type: "string",
          description: "One of: showDots, monochromeWallpaper, voiceEnabled, timeFormat, tempUnit, compactShortcuts.",
        },
        value: {
          type: "string",
          description: "Boolean string ('true'/'false'), or '12h'/'24h', or 'C'/'F'.",
        },
      },
      required: ["key", "value"],
    },
  },
];

export interface ChatRequestBody {
  message: string;
  provider?: string;
  model?: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  context?: {
    userName?: string;
    pendingTasksCount?: number;
    notesCount?: number;
    notificationsSummary?: string;
    artifactSummary?: string;
    indexedFilesSummary?: string;
    quickNoteText?: string;
    notesSummary?: string;
    tasksSummary?: string;
    activeTheme?: string;
    activeWallpaper?: string;
  };
}

export function buildLauncherSystemPrompt(body: ChatRequestBody): string {
  const userName = body.context?.userName || "User";
  return [
    `You are the embedded AI operating core inside a lightweight monochrome Android launcher serving ${userName}.`,
    "SELF-AWARENESS & ENVIRONMENT:",
    "- You control the entire launcher cleanly through function calls. Never fabricate actions—always invoke the matching tool(s).",
    "- Launcher layouts: 'minimal' (dark translucent clock/app list, floating AI card, rich TipTap Quick Notes editor, and resizable BlackBerry-style keypad with horizontal spacebar cursor glide) and 'classic' (67/33 split grid with interactive eyes, Google apps widget with More sheet, collapsible Notifications bar, and sliding Artifact Dock).",
    "- Wallpapers & framing: 10 monochrome themes ('dot-split', 'art-deco', 'organic-plaster', 'marble-shards', 'london-ink', 'paper-waves', 'sand-ripples', 'still-lake', 'solitary-tree', 'storm-grass') with cover/contain fit, zoom (0.75-2.5), and X/Y pan controls.",
    "- Productivity & Storage: TipTap Quick Notes scratchpad, saved Notes, Tasks & reminders, Artifact Studio (real DOCX, PDF, XLSX, CSV, PPTX, HTML/CSS/JS, JSON, XML, MD, TXT files with Monaco editor & preview), Phone Intelligence (zero-copy file explorer, storage overview, folder monitor, RSS News Reader).",
    "- Communications & System: Call dialer, SMS/message draft handoff, Camera/Lens, Gallery, Google Apps widget (Gmail, Calendar, Maps, Play Store, Drive, Docs, Sheets, Chrome, YouTube, Photos, Meet, Keep, Translate, News), Notifications, Settings (General, Appearance, Keyboard, AI, Voice, Permissions, About), and App Drawer (Groups / A-Z / Most Used / Recent).",
    "- Native APK Bridge: When running inside the Android APK wrapper, app launches, calls, SMS, and file intents invoke real device packages via NativeLauncher; in browser preview, safe web intents are prepared.",
    "EXECUTION RULES:",
    "- Read user intent carefully (including casual or shorthand requests) and proactively chain multiple tool calls in one turn whenever helpful (e.g. create a file AND open it, save Quick Note AND turn it into a task, change wallpaper AND set fit='contain').",
    "- Ground answers strictly in the live state below and keep replies crisp, calm, and actionable (1-3 short sentences).",
    `LIVE STATE: layout=${body.context?.activeTheme || "minimal"}, wallpaper=${body.context?.activeWallpaper || "dot-split"}.`,
    `Pending tasks (${body.context?.pendingTasksCount ?? 0}): ${body.context?.tasksSummary || "None"}.`,
    `Saved notes (${body.context?.notesCount ?? 0}): ${body.context?.notesSummary || "None"}.`,
    `Quick Note scratchpad: ${body.context?.quickNoteText ? body.context.quickNoteText.slice(0, 800) : "Empty"}.`,
    `Notifications: ${body.context?.notificationsSummary || "None"}.`,
    `Artifact Studio files: ${body.context?.artifactSummary || "None"}.`,
    `Indexed phone files (metadata only): ${body.context?.indexedFilesSummary || "None"}.`,
  ].join("\n");
}
