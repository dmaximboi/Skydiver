import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useState,
} from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { TextSelection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Code,
  FileCode2,
  Heading1,
  Heading2,
  Heading3,
  IndentDecrease,
  IndentIncrease,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Sparkles,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";

export interface TipTapQuickNoteHandle {
  insertText: (text: string) => void;
  deleteBack: () => void;
  insertNewline: () => void;
  moveCursor: (delta: number) => void;
  clear: () => void;
  getText: () => string;
  getHTML: () => string;
  setContent: (htmlOrText: string) => void;
  appendContent: (htmlOrText: string) => void;
}

interface TipTapQuickNoteProps {
  initialContent: string;
  onChange: (payload: { html: string; text: string }) => void;
  onSendToAI?: (text: string) => void;
  variant?: "dark" | "light";
  placeholder?: string;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
}

function normalizeInitialHtml(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("<")) return raw;
  return trimmed
    .split("\n")
    .map((line) => `<p>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`)
    .join("");
}

export const TipTapQuickNote = forwardRef<
  TipTapQuickNoteHandle,
  TipTapQuickNoteProps
>(
  (
    {
      initialContent,
      onChange,
      onSendToAI,
      variant = "dark",
      placeholder = "need to keep in mind...",
      footerLeft,
      footerRight,
    },
    ref
  ) => {
    const [toolbarOpen, setToolbarOpen] = useState(false);

    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
        }),
        Underline,
        TaskList,
        TaskItem.configure({ nested: true }),
        TextAlign.configure({ types: ["heading", "paragraph"] }),
        Placeholder.configure({ placeholder }),
      ],
      content: normalizeInitialHtml(initialContent),
      editorProps: {
        attributes: {
          inputmode: "none",
          "aria-label": "Rich Quick Notes Editor",
          class:
            variant === "dark"
              ? "text-[14.5px] text-[#F5F5F5] min-h-full focus:outline-none"
              : "text-[14px] text-[#171717] min-h-full focus:outline-none",
        },
      },
      onUpdate: ({ editor: ed }) => {
        onChange({
          html: ed.getHTML(),
          text: ed.getText({ blockSeparator: "\n" }),
        });
      },
    });

    // Keep editor synced if initialContent is updated externally (e.g. from AI)
    useEffect(() => {
      if (!editor) return;
      const incoming = normalizeInitialHtml(initialContent);
      if (incoming === "" && editor.getText().trim() !== "") {
        editor.commands.clearContent(false);
      }
    }, [initialContent, editor]);

    useImperativeHandle(
      ref,
      () => ({
        insertText: (text: string) => {
          editor?.chain().focus().insertContent(text).run();
        },
        deleteBack: () => {
          if (!editor) return;
          const { state, dispatch } = editor.view;
          const { from, to, empty } = state.selection;
          if (!empty) {
            editor.commands.deleteSelection();
            return;
          }
          if (from > 1) {
            dispatch(state.tr.delete(from - 1, to));
            editor.commands.focus();
          }
        },
        insertNewline: () => {
          if (!editor) return;
          if (editor.isActive("listItem")) {
            editor.chain().focus().splitListItem("listItem").run();
          } else if (editor.isActive("taskItem")) {
            editor.chain().focus().splitListItem("taskItem").run();
          } else {
            editor.chain().focus().enter().run();
          }
        },
        moveCursor: (delta: number) => {
          if (!editor || delta === 0) return;
          const { state, dispatch } = editor.view;
          const maxPos = state.doc.content.size;
          const nextPos = Math.max(1, Math.min(maxPos - 1, state.selection.head + delta));
          try {
            const tr = state.tr.setSelection(TextSelection.near(state.doc.resolve(nextPos)));
            dispatch(tr.scrollIntoView());
            editor.commands.focus();
          } catch {
            // Fallback safe clamp
          }
        },
        clear: () => {
          editor?.commands.clearContent(true);
        },
        getText: () => editor?.getText({ blockSeparator: "\n" }) ?? "",
        getHTML: () => editor?.getHTML() ?? "",
        setContent: (htmlOrText: string) => {
          if (!editor) return;
          const html = normalizeInitialHtml(htmlOrText);
          editor.commands.setContent(html, { emitUpdate: true });
        },
        appendContent: (htmlOrText: string) => {
          if (!editor) return;
          const html = normalizeInitialHtml(htmlOrText);
          editor.chain().focus("end").insertContent(html).run();
        },
      }),
      [editor]
    );

    const isDark = variant === "dark";

    const btnClass = (active?: boolean) =>
      `h-7 min-w-[28px] px-1.5 rounded-md flex items-center justify-center transition-colors shrink-0 ${
        active
          ? isDark
            ? "bg-[#FFFFFF] text-[#000000]"
            : "bg-[#171717] text-[#FFFFFF]"
          : isDark
            ? "text-[#D4D4D4] hover:bg-[#FFFFFF]/12"
            : "text-[#262626] hover:bg-[#E5E5E5]"
      }`;

    const dividerClass = isDark
      ? "w-px h-4 bg-[#FFFFFF]/14 mx-0.5 shrink-0"
      : "w-px h-4 bg-[#E5E5E5] mx-0.5 shrink-0";

    const handleTabIndent = () => {
      if (!editor) return;
      if (editor.can().sinkListItem("listItem")) {
        editor.chain().focus().sinkListItem("listItem").run();
      } else if (editor.can().sinkListItem("taskItem")) {
        editor.chain().focus().sinkListItem("taskItem").run();
      } else {
        editor.chain().focus().insertContent("    ").run();
      }
    };

    const handleOutdent = () => {
      if (!editor) return;
      if (editor.can().liftListItem("listItem")) {
        editor.chain().focus().liftListItem("listItem").run();
      } else if (editor.can().liftListItem("taskItem")) {
        editor.chain().focus().liftListItem("taskItem").run();
      }
    };

    const currentText = editor?.getText({ blockSeparator: "\n" }).trim() ?? "";

    return (
      <div
        data-no-swipe="true"
        className={`flex-1 min-h-0 flex flex-col overflow-hidden rounded-[24px] border ${
          isDark
            ? "bg-[#171717]/90 backdrop-blur-2xl border-[#FFFFFF]/12 shadow-2xl"
            : "bg-[#FFFFFF] border-[#E5E5E5]"
        }`}
      >
        {/* Top slim handle bar that slides down the full TipTap toolbar */}
        <div
          className={`flex items-center justify-between px-3.5 py-2 border-b shrink-0 ${
            isDark ? "border-[#FFFFFF]/10" : "border-[#E5E5E5]"
          }`}
        >
          <button
            type="button"
            onClick={() => setToolbarOpen((o) => !o)}
            aria-expanded={toolbarOpen}
            className={`flex items-center gap-1.5 text-[11.5px] font-medium transition-colors ${
              isDark
                ? "text-[#D4D4D4] hover:text-[#FFFFFF]"
                : "text-[#262626] hover:text-[#000000]"
            }`}
          >
            <span className="font-mono-tabular font-semibold tracking-tight">
              Aa
            </span>
            <span>Format</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                toolbarOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <div className="flex items-center gap-1">
            {onSendToAI && (
              <button
                type="button"
                disabled={!currentText}
                onClick={() => onSendToAI(currentText)}
                className={`h-6 px-2 rounded-md text-[11px] font-semibold flex items-center gap-1 disabled:opacity-35 transition-colors whitespace-nowrap ${
                  isDark
                    ? "text-[#FFFFFF] hover:bg-[#FFFFFF]/12"
                    : "text-[#171717] hover:bg-[#F5F5F5]"
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Send to AI</span>
              </button>
            )}
          </div>
        </div>

        {/* Smooth slide-down TipTap formatting toolbar */}
        <div
          className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out shrink-0 ${
            toolbarOpen
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0 pointer-events-none"
          }`}
        >
          <div className="overflow-hidden">
            <div
              className={`px-2.5 py-2 border-b flex items-center gap-0.5 overflow-x-auto skydive-scroll ${
                isDark
                  ? "bg-[#0F0F0F]/70 border-[#FFFFFF]/10"
                  : "bg-[#F5F5F5] border-[#E5E5E5]"
              }`}
            >
              {/* Undo / Redo */}
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().undo().run()}
                aria-label="Undo"
                className={btnClass(false)}
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().redo().run()}
                aria-label="Redo"
                className={btnClass(false)}
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>

              <span className={dividerClass} />

              {/* Headings */}
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() =>
                  editor?.chain().focus().toggleHeading({ level: 1 }).run()
                }
                aria-label="Heading 1"
                className={btnClass(editor?.isActive("heading", { level: 1 }))}
              >
                <Heading1 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() =>
                  editor?.chain().focus().toggleHeading({ level: 2 }).run()
                }
                aria-label="Heading 2"
                className={btnClass(editor?.isActive("heading", { level: 2 }))}
              >
                <Heading2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() =>
                  editor?.chain().focus().toggleHeading({ level: 3 }).run()
                }
                aria-label="Heading 3"
                className={btnClass(editor?.isActive("heading", { level: 3 }))}
              >
                <Heading3 className="w-3.5 h-3.5" />
              </button>

              <span className={dividerClass} />

              {/* Inline marks */}
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().toggleBold().run()}
                aria-label="Bold"
                className={btnClass(editor?.isActive("bold"))}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().toggleItalic().run()}
                aria-label="Italic"
                className={btnClass(editor?.isActive("italic"))}
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().toggleUnderline().run()}
                aria-label="Underline"
                className={btnClass(editor?.isActive("underline"))}
              >
                <UnderlineIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().toggleStrike().run()}
                aria-label="Strikethrough"
                className={btnClass(editor?.isActive("strike"))}
              >
                <Strikethrough className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().toggleCode().run()}
                aria-label="Inline code"
                className={btnClass(editor?.isActive("code"))}
              >
                <Code className="w-3.5 h-3.5" />
              </button>

              <span className={dividerClass} />

              {/* Lists + Tabulate */}
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
                aria-label="Bullet list"
                className={btnClass(editor?.isActive("bulletList"))}
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() =>
                  editor?.chain().focus().toggleOrderedList().run()
                }
                aria-label="Numbered list"
                className={btnClass(editor?.isActive("orderedList"))}
              >
                <ListOrdered className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().toggleTaskList().run()}
                aria-label="Checklist"
                className={btnClass(editor?.isActive("taskList"))}
              >
                <ListChecks className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={handleTabIndent}
                aria-label="Indent / Tabulate"
                className={btnClass(false)}
              >
                <IndentIncrease className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={handleOutdent}
                aria-label="Outdent"
                className={btnClass(false)}
              >
                <IndentDecrease className="w-3.5 h-3.5" />
              </button>

              <span className={dividerClass} />

              {/* Blocks & Align */}
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                aria-label="Blockquote"
                className={btnClass(editor?.isActive("blockquote"))}
              >
                <Quote className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
                aria-label="Code block"
                className={btnClass(editor?.isActive("codeBlock"))}
              >
                <FileCode2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() =>
                  editor?.chain().focus().setHorizontalRule().run()
                }
                aria-label="Horizontal rule"
                className={btnClass(false)}
              >
                <Minus className="w-3.5 h-3.5" />
              </button>

              <span className={dividerClass} />

              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() =>
                  editor?.chain().focus().setTextAlign("left").run()
                }
                aria-label="Align left"
                className={btnClass(editor?.isActive({ textAlign: "left" }))}
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() =>
                  editor?.chain().focus().setTextAlign("center").run()
                }
                aria-label="Align center"
                className={btnClass(editor?.isActive({ textAlign: "center" }))}
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() =>
                  editor?.chain().focus().setTextAlign("right").run()
                }
                aria-label="Align right"
                className={btnClass(editor?.isActive({ textAlign: "right" }))}
              >
                <AlignRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable TipTap editor body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto px-4 py-3 skydive-scroll skydive-tiptap ${
            isDark ? "" : "skydive-tiptap-light"
          }`}
          onClick={() => editor?.commands.focus()}
        >
          <EditorContent editor={editor} className="h-full" />
        </div>

        {(footerLeft || footerRight) && (
          <div
            className={`px-4 py-2 border-t flex items-center justify-between text-[10.5px] shrink-0 ${
              isDark
                ? "border-[#FFFFFF]/8 text-[#A3A3A3]"
                : "border-[#E5E5E5] text-[#A3A3A3]"
            }`}
          >
            <div>{footerLeft}</div>
            <div>{footerRight}</div>
          </div>
        )}
      </div>
    );
  }
);

TipTapQuickNote.displayName = "TipTapQuickNote";
