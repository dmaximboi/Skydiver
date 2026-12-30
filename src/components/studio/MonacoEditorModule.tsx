import React, { useEffect, useRef, useState } from "react";
import Editor, { loader, type OnMount } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import editorWorker from "monaco-editor/editor/editor.worker.js?worker";
import jsonWorker from "monaco-editor/language/json/json.worker.js?worker";
import cssWorker from "monaco-editor/language/css/css.worker.js?worker";
import htmlWorker from "monaco-editor/language/html/html.worker.js?worker";
import tsWorker from "monaco-editor/language/typescript/ts.worker.js?worker";
import { Search, Save } from "lucide-react";
import { MonoSwitch } from "../ui/MonoSwitch";

let monacoBootstrapped = false;

function ensureMonacoConfigured() {
  if (monacoBootstrapped) return;
  monacoBootstrapped = true;

  (
    self as unknown as {
      MonacoEnvironment?: {
        getWorker: (_moduleId: string, label: string) => Worker;
      };
    }
  ).MonacoEnvironment = {
    getWorker(_moduleId: string, label: string) {
      if (label === "json") return new jsonWorker();
      if (label === "css" || label === "scss" || label === "less") {
        return new cssWorker();
      }
      if (label === "html" || label === "handlebars" || label === "razor") {
        return new htmlWorker();
      }
      if (label === "typescript" || label === "javascript") {
        return new tsWorker();
      }
      return new editorWorker();
    },
  };

  loader.config({ monaco });

  monaco.editor.defineTheme("skydive-light", {
    base: "vs",
    inherit: false,
    rules: [
      { token: "", foreground: "171717", background: "FFFFFF" },
      { token: "comment", foreground: "A3A3A3", fontStyle: "italic" },
      { token: "keyword", foreground: "000000", fontStyle: "bold" },
      { token: "string", foreground: "262626" },
      { token: "number", foreground: "171717", fontStyle: "bold" },
      { token: "tag", foreground: "000000", fontStyle: "bold" },
      { token: "attribute.name", foreground: "262626" },
      { token: "attribute.value", foreground: "525252" },
    ],
    colors: {
      "editor.background": "#FFFFFF",
      "editor.foreground": "#171717",
      "editorLineNumber.foreground": "#A3A3A3",
      "editorLineNumber.activeForeground": "#171717",
      "editor.selectionBackground": "#E5E5E5",
      "editor.lineHighlightBackground": "#F5F5F5",
      "editorCursor.foreground": "#000000",
      "editorIndentGuide.background1": "#E5E5E5",
    },
  });

  monaco.editor.defineTheme("skydive-dark", {
    base: "vs-dark",
    inherit: false,
    rules: [
      { token: "", foreground: "F5F5F5", background: "171717" },
      { token: "comment", foreground: "737373", fontStyle: "italic" },
      { token: "keyword", foreground: "FFFFFF", fontStyle: "bold" },
      { token: "string", foreground: "E5E5E5" },
      { token: "number", foreground: "FFFFFF", fontStyle: "bold" },
      { token: "tag", foreground: "FFFFFF", fontStyle: "bold" },
      { token: "attribute.name", foreground: "E5E5E5" },
      { token: "attribute.value", foreground: "A3A3A3" },
    ],
    colors: {
      "editor.background": "#171717",
      "editor.foreground": "#F5F5F5",
      "editorLineNumber.foreground": "#737373",
      "editorLineNumber.activeForeground": "#FFFFFF",
      "editor.selectionBackground": "#262626",
      "editor.lineHighlightBackground": "#262626",
      "editorCursor.foreground": "#FFFFFF",
      "editorIndentGuide.background1": "#262626",
    },
  });
}

export function extensionToMonacoLanguage(extension: string): string {
  switch (extension.toLowerCase()) {
    case "html":
      return "html";
    case "css":
      return "css";
    case "js":
    case "jsx":
    case "mjs":
      return "javascript";
    case "ts":
    case "tsx":
      return "typescript";
    case "py":
      return "python";
    case "java":
      return "java";
    case "kt":
      return "kotlin";
    case "c":
    case "h":
    case "cpp":
      return "cpp";
    case "go":
      return "go";
    case "rs":
      return "rust";
    case "php":
      return "php";
    case "sql":
      return "sql";
    case "sh":
      return "shell";
    case "yml":
    case "yaml":
      return "yaml";
    case "svg":
      return "xml";
    case "json":
      return "json";
    case "xml":
      return "xml";
    case "md":
      return "markdown";
    default:
      return "plaintext";
  }
}

interface MonacoEditorModuleProps {
  value: string;
  extension: string;
  onChange: (next: string) => void;
  onSave: () => void;
  hasUnsavedChanges: boolean;
}

export const MonacoEditorModule: React.FC<MonacoEditorModuleProps> = ({
  value,
  extension,
  onChange,
  onSave,
  hasUnsavedChanges,
}) => {
  ensureMonacoConfigured();
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const [darkTheme, setDarkTheme] = useState(false);
  const [wordWrap, setWordWrap] = useState(true);

  useEffect(() => {
    monaco.editor.setTheme(darkTheme ? "skydive-dark" : "skydive-light");
  }, [darkTheme]);

  const handleMount: OnMount = (editor, monacoInst) => {
    editorRef.current = editor;
    monacoInst.editor.setTheme(darkTheme ? "skydive-dark" : "skydive-light");
    editor.addCommand(monacoInst.KeyMod.CtrlCmd | monacoInst.KeyCode.KeyS, () => {
      onSave();
    });
  };

  const triggerFindReplace = () => {
    editorRef.current?.focus();
    editorRef.current?.getAction("editor.action.startFindReplaceAction")?.run();
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#FFFFFF]">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[#E5E5E5] bg-[#F5F5F5] shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono-tabular text-[11px] font-semibold text-[#262626] uppercase">
            {extensionToMonacoLanguage(extension)}
          </span>
          <span className="text-[#A3A3A3]" aria-hidden="true">
            ·
          </span>
          <span className="text-[11px] text-[#A3A3A3]">
            {hasUnsavedChanges ? "Modified" : "Saved"}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={triggerFindReplace}
            title="Find & Replace"
            className="px-2 py-1 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] text-[11px] font-semibold text-[#171717] flex items-center gap-1 hover:border-[#171717] whitespace-nowrap shrink-0"
          >
            <Search className="w-3 h-3" />
            <span>Find</span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-semibold text-[#262626]">Wrap</span>
            <MonoSwitch
              size="sm"
              checked={wordWrap}
              onChange={setWordWrap}
              ariaLabel="Toggle Word Wrap"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-semibold text-[#262626]">Dark</span>
            <MonoSwitch
              size="sm"
              checked={darkTheme}
              onChange={setDarkTheme}
              ariaLabel="Toggle Dark Editor Theme"
            />
          </div>

          <button
            type="button"
            onClick={onSave}
            className="px-2.5 py-1 rounded-lg bg-[#171717] text-[#FFFFFF] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#000000] whitespace-nowrap shrink-0"
          >
            <Save className="w-3 h-3" />
            <span>Save</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <Editor
          height="100%"
          language={extensionToMonacoLanguage(extension)}
          value={value}
          theme={darkTheme ? "skydive-dark" : "skydive-light"}
          onChange={(val) => onChange(val ?? "")}
          onMount={handleMount}
          options={{
            minimap: { enabled: false },
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: 12.5,
            lineHeight: 20,
            folding: true,
            lineNumbers: "on",
            wordWrap: wordWrap ? "on" : "off",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            padding: { top: 10, bottom: 10 },
          }}
        />
      </div>
    </div>
  );
};
