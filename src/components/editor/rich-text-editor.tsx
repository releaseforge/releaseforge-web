"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  minHeightClassName?: string;
}

interface ToolbarAction {
  label: string;
  title: string;
  command: string;
  content: ReactNode;
  className?: string;
}

const actions: ToolbarAction[] = [
  {
    label: "Bold",
    title: "Bold (Ctrl+B)",
    command: "bold",
    content: <span className="font-bold">B</span>,
  },
  {
    label: "Italic",
    title: "Italic (Ctrl+I)",
    command: "italic",
    content: <span className="font-serif italic">I</span>,
  },
  {
    label: "Underline",
    title: "Underline (Ctrl+U)",
    command: "underline",
    content: <span className="underline">U</span>,
  },
  {
    label: "Bulleted list",
    title: "Bulleted list",
    command: "insertUnorderedList",
    content: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="5" cy="7" r="1" fill="currentColor" />
        <circle cx="5" cy="12" r="1" fill="currentColor" />
        <circle cx="5" cy="17" r="1" fill="currentColor" />
        <path d="M10 7h10M10 12h10M10 17h10" />
      </svg>
    ),
  },
  {
    label: "Numbered list",
    title: "Numbered list",
    command: "insertOrderedList",
    content: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 7h10M10 12h10M10 17h10" />
        <path d="M4 6h1v4M4 15h2M4 17h2M5 13v1" />
      </svg>
    ),
  },
  {
    label: "Clear formatting",
    title: "Clear formatting",
    command: "removeFormat",
    content: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 7V4h16v3M9 20h6M13 4l-3 16" />
        <path d="m17 14 5 5M22 14l-5 5" />
      </svg>
    ),
  },
];

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Add deployment details…",
  ariaLabel = "Rich text editor",
  disabled = false,
  minHeightClassName = "min-h-[170px]",
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (editor.innerHTML !== value) {
      editor.innerHTML = value || "";
    }
  }, [value]);

  const runCommand = (command: string) => {
    if (disabled) return;
    editorRef.current?.focus();
    document.execCommand(command, false);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  return (
    <div className="overflow-hidden rounded-md border border-input bg-background shadow-sm focus-within:ring-1 focus-within:ring-ring">
      <div
        role="toolbar"
        aria-label="Text formatting"
        className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1"
      >
        {actions.map((action) => (
          <button
            key={action.command}
            type="button"
            title={action.title}
            aria-label={action.label}
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand(action.command)}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
          >
            {action.content}
          </button>
        ))}
      </div>

      <div
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        aria-disabled={disabled}
        contentEditable={!disabled}
        suppressContentEditableWarning
        tabIndex={disabled ? -1 : 0}
        data-placeholder={placeholder}
        onInput={(event) => onChange(event.currentTarget.innerHTML)}
        className={`rich-text-editor w-full px-3 py-2 text-sm outline-none ${minHeightClassName} ${
          disabled ? "cursor-not-allowed opacity-50" : ""
        }`}
      />
    </div>
  );
}
