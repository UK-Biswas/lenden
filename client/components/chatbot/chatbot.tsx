"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bot, LogIn, MessageCircle, Send, Sparkles, X } from "lucide-react";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Hi! I'm the Bechedaw assistant. Ask me about buying, selling, orders, payments or how Bechedaw.com works.",
};

const SUGGESTIONS = [
  "How do I buy an item?",
  "How do I become a seller?",
  "How do payments work?",
  "Can I review a seller?",
];

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  async function sendMessage(rawText: string) {
    const text = rawText.trim().slice(0, 2000);
    if (!text || isLoading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setInput("");
    setError("");
    setNeedsLogin(false);
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages.slice(-12) }),
      });

      let data: { reply?: string; error?: string } = {};
      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        if (response.status === 401) setNeedsLogin(true);
        throw new Error(data.error || "Request failed");
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: data.reply || "Sorry, I could not generate a reply. Please try again.",
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Sorry, something went wrong. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    void sendMessage(input);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(input);
    }
  }

  function closeChat() {
    setIsOpen(false);
    launcherRef.current?.focus();
  }

  function handlePanelKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeChat();
    }
  }

  return (
    <>
      {isOpen && (
        <section
          id="lenden-assistant-chat"
          role="dialog"
          aria-modal="false"
          aria-label="Bechedaw assistant chat"
          aria-busy={isLoading}
          onKeyDown={handlePanelKeyDown}
          className="fixed bottom-20 right-3 z-[70] flex h-[min(540px,72vh)] w-[min(380px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-border bg-white shadow-[0_24px_70px_rgba(23,21,47,0.24)] sm:right-5"
        >
          <div className="relative flex items-center justify-between overflow-hidden bg-primary px-4 py-3.5 text-white">
            <div className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-secondary/50 blur-2xl" />
            <div className="relative flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-secondary text-white shadow-sm">
                <Bot className="size-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold leading-tight">Bechedaw Assistant</h3>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-white/65">
                  <Sparkles className="size-3 text-accent" /> Website help &amp; marketplace info
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeChat}
              aria-label="Close chat"
              className="relative grid size-8 place-items-center rounded-lg text-white/75 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          <div
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            aria-label="Conversation"
            className="flex-1 space-y-3 overflow-y-auto bg-surface/60 p-3.5"
          >
            {messages.map((message, index) => (
              <div
                key={index}
                className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                  message.role === "user"
                    ? "ml-auto rounded-br-md bg-secondary text-white shadow-sm"
                    : "rounded-bl-md border border-border bg-white text-foreground shadow-sm"
                }`}
              >
                {message.content}
              </div>
            ))}

            {messages.length === 1 && !isLoading && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void sendMessage(suggestion)}
                    className="rounded-full border border-border bg-white px-3 py-1.5 text-[11px] font-medium text-foreground transition hover:border-accent hover:bg-surface-2 cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}

            {isLoading && (
              <div
                role="status"
                className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md border border-border bg-white px-3.5 py-3 shadow-sm"
              >
                <span className="size-1.5 animate-bounce rounded-full bg-secondary [animation-delay:-0.3s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-secondary [animation-delay:-0.15s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-secondary" />
                <span className="ml-1 text-xs text-muted">Thinking…</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-5 text-red-700"
              >
                <p>{error}</p>
                {needsLogin && (
                  <Link
                    href="/login"
                    onClick={closeChat}
                    className="mt-1.5 inline-flex items-center gap-1 font-semibold text-red-800 underline"
                  >
                    <LogIn className="size-3.5" /> Log in to continue
                  </Link>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-border bg-white p-3">
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about Bechedaw.com..."
              maxLength={2000}
              aria-label="Chat message"
              enterKeyHint="send"
              disabled={isLoading}
              className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 text-sm outline-none transition focus:border-secondary focus:bg-white focus:ring-2 focus:ring-accent/25 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label={isLoading ? "Sending" : "Send message"}
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-white shadow-sm transition hover:bg-secondary/90 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="size-4" />
            </button>
          </form>
        </section>
      )}

      <button
        ref={launcherRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close chat" : "Chat with us"}
        aria-expanded={isOpen}
        aria-controls="lenden-assistant-chat"
        aria-haspopup="dialog"
        className="fixed bottom-4 right-3 z-[70] inline-flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white shadow-[0_12px_35px_rgba(23,21,47,0.35)] transition hover:bg-primary/90 hover:shadow-[0_14px_40px_rgba(118,86,232,0.4)] sm:right-5 cursor-pointer"
      >
        <span className="grid size-8 place-items-center rounded-full bg-secondary">
          {isOpen ? <X className="size-4" /> : <MessageCircle className="size-4" />}
        </span>
        <span className="hidden sm:inline">{isOpen ? "Close Chat" : "Chat with us"}</span>
      </button>
    </>
  );
}
