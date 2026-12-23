"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAskAssistant } from "@/application/hooks/use-assistant";
import type { AssistantMessage } from "@/data/api/assistant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const SUGGESTIONS = [
  "What products and services exist?",
  "Which deployments failed or are in progress?",
  "What are the pending deployment requests?",
  "Summarize the latest deployment tracker",
  "How does the deployment tracker email work?",
];

const STORAGE_KEY = "releaseforge.assistant.chat";

interface ChatMessage extends AssistantMessage {
  isError?: boolean;
}

function loadMessages(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatMessage[];
    return Array.isArray(parsed)
      ? parsed.filter(
          (message) =>
            (message.role === "user" || message.role === "assistant") &&
            typeof message.content === "string",
        )
      : [];
  } catch {
    return [];
  }
}

export function AssistantWidget() {
  const askAssistant = useAskAssistant();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages(loadMessages());
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Storage can be full or blocked. Chat still works in memory.
    }
  }, [messages]);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, open, askAssistant.isPending]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || askAssistant.isPending) return;

    const history = messages
      .slice(-10)
      .map(({ role, content }) => ({ role, content }));
    setQuestion("");
    setCopiedIndex(null);
    setMessages((current) => [...current, { role: "user", content: trimmed }]);

    try {
      const result = await askAssistant.mutateAsync({ question: trimmed, history });
      setMessages((current) => [
        ...current,
        { role: "assistant", content: result.answer },
      ]);
    } catch (failure) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content:
            failure instanceof Error
              ? failure.message
              : "The assistant could not answer.",
          isError: true,
        },
      ]);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(question);
  };

  const copyMessage = async (index: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      // Clipboard may be blocked. Nothing else to do.
    }
  };

  const retry = () => {
    const lastUser = [...messages].reverse().find((message) => message.role === "user");
    if (!lastUser) return;

    // Remove the failed reply, then ask the same question again.
    setMessages((current) => {
      const trimmed = [...current];
      if (trimmed.at(-1)?.isError) trimmed.pop();
      if (trimmed.at(-1)?.role === "user") trimmed.pop();
      return trimmed;
    });

    window.setTimeout(() => void send(lastUser.content), 0);
  };

  return (
    <>
      {open && (
        <section
          aria-label="ReleaseForge assistant"
          className="fixed bottom-20 right-4 z-50 flex w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border bg-background shadow-xl sm:right-6"
        >
          <header className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">ReleaseForge Assistant</h2>
              <p className="text-[11px] text-muted-foreground">
                Local AI with Ollama · all features
              </p>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setMessages([]);
                    setCopiedIndex(null);
                  }}
                  disabled={askAssistant.isPending}
                >
                  Clear
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Close assistant"
                onClick={() => setOpen(false)}
              >
                ×
              </Button>
            </div>
          </header>

          <div className="flex max-h-[60vh] min-h-40 flex-col gap-2 overflow-y-auto px-4 py-3 sm:max-h-96">
            {messages.length === 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-muted-foreground">
                  Ask about products, services, releases, deployments, requests,
                  deployment trackers or emails.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={askAssistant.isPending}
                      onClick={() => void send(suggestion)}
                      className="cursor-pointer rounded-full border px-2.5 py-1 text-left text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`group max-w-[88%] rounded-lg px-3 py-2 text-sm ${
                    message.role === "user"
                      ? "self-end whitespace-pre-wrap bg-primary text-primary-foreground"
                      : message.isError
                        ? "self-start border border-destructive/40 bg-destructive/5"
                        : "self-start border bg-muted/30"
                  }`}
                >
                  <p className={message.role === "assistant" ? "whitespace-pre-wrap" : undefined}>
                    {message.content}
                  </p>
                  {message.role === "assistant" && (
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      {message.isError && index === messages.length - 1 ? (
                        <button
                          type="button"
                          onClick={retry}
                          disabled={askAssistant.isPending}
                          className="cursor-pointer font-medium text-foreground underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Retry
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void copyMessage(index, message.content)}
                          className="cursor-pointer underline-offset-2 hover:text-foreground hover:underline"
                        >
                          {copiedIndex === index ? "Copied" : "Copy"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {askAssistant.isPending && (
              <div className="flex items-center gap-2 self-start rounded-lg border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" aria-hidden="true" />
                Thinking…
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t px-3 py-2"
          >
            <Input
              aria-label="Ask the ReleaseForge assistant"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask anything about ReleaseForge…"
              maxLength={1000}
              className="min-w-0 flex-1"
            />
            <Button
              type="submit"
              size="sm"
              disabled={askAssistant.isPending || !question.trim()}
            >
              Send
            </Button>
          </form>
        </section>
      )}

      <button
        type="button"
        aria-label={open ? "Close ReleaseForge assistant" : "Open ReleaseForge assistant"}
        onClick={() => setOpen((current) => !current)}
        className="fixed bottom-5 right-4 z-50 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg transition-transform hover:scale-105 sm:right-6"
      >
        <SparkleIcon />
        <span>Ask AI</span>
      </button>
    </>
  );
}

function SparkleIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v4M12 17v4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M3 12h4M17 12h4M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8" />
    </svg>
  );
}
