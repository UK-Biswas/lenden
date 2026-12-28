import { NextResponse } from "next/server";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Thin same-origin proxy. The browser never receives the Gemini API key:
 * this route verifies the Better Auth session, mints a short-lived JWT and
 * forwards the conversation to the Express backend (`POST /api/chat`), which
 * is the only place that talks to Google Gemini.
 */
export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json(
        { error: "Please log in to use the Bechedaw assistant." },
        { status: 401 }
      );
    }

    let body: { messages?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const messages: ChatMessage[] = rawMessages
      .filter(
        (item): item is { role: "user" | "assistant"; content: string } =>
          Boolean(item) &&
          typeof item === "object" &&
          ["user", "assistant"].includes((item as { role?: string }).role || "") &&
          typeof (item as { content?: unknown }).content === "string"
      )
      .slice(-12)
      .map((item) => ({ role: item.role, content: item.content.trim().slice(0, 2000) }))
      .filter((item) => item.content.length > 0);

    if (!messages.length || messages[messages.length - 1].role !== "user") {
      return NextResponse.json({ error: "Please send a valid message." }, { status: 400 });
    }

    const tokenResult = await auth.api.getToken({ headers: await headers() });
    const token = (tokenResult as { token?: string } | null)?.token;
    if (!token) {
      return NextResponse.json(
        { error: "Could not verify your session. Please log in again." },
        { status: 401 }
      );
    }

    const base = (
      process.env.BACKEND_API_URL ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      "http://localhost:5000"
    ).replace(/\/+$/, "");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 65000);
    let upstream: Response;
    try {
      upstream = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messages }),
        cache: "no-store",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const data = (await upstream.json().catch(() => null)) as
      | { reply?: string; message?: string; error?: string }
      | null;

    if (!upstream.ok) {
      return NextResponse.json(
        { error: data?.message || data?.error || "The assistant is unavailable right now." },
        { status: upstream.status }
      );
    }

    return NextResponse.json({
      reply:
        data?.reply ||
        "Sorry, I could not generate a reply right now. Please try again or contact support@lenden.com.",
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    console.error("Chat proxy error:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: aborted ? "The assistant took too long to respond. Please try again." : "Sorry, the assistant is unavailable right now. Please try again shortly." },
      { status: aborted ? 504 : 500 }
    );
  }
}
