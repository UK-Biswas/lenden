import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { buildSystemInstruction } from "@/lib/ai/website-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(key: string) {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  if (bucket.count > MAX_REQUESTS_PER_WINDOW) return true;
  return false;
}

function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return ip;
}

async function getLiveListingsContext() {
  const base = (
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    "http://localhost:5000"
  ).replace(/\/+$/, "");
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${base}/api/ai/context`, {
      cache: "no-store",
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));
    if (!res.ok) return "";
    const data = (await res.json()) as {
      listings?: Array<{
        title?: string;
        price?: number;
        category?: string;
        condition?: string;
        location?: string;
        id?: string;
        url?: string;
      }>;
    };
    const siteBase = (
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.BETTER_AUTH_URL ||
      "http://localhost:3000"
    ).replace(/\/+$/, "");
    const listings = Array.isArray(data.listings) ? data.listings.slice(0, 20) : [];
    if (listings.length === 0) {
      return "LIVE LISTINGS:\nThere are currently no approved active listings in the marketplace.";
    }
    const rows = listings.map((item, index) => {
      const link = item.id ? `${siteBase}/listings/${item.id}` : item.url;
      const parts = [
        `${index + 1}. ${item.title || "Untitled listing"}`,
        item.price !== undefined ? `price \u09F3${item.price}` : null,
        item.category ? `category ${item.category}` : null,
        item.condition ? `condition ${item.condition}` : null,
        item.location ? `location ${item.location}` : null,
        link ? `link ${link}` : null,
      ].filter(Boolean);
      return parts.join(" | ");
    });
    return `LIVE LISTINGS (real, approved, active listings from the database at request time):\n${rows.join("\n")}`;
  } catch {
    return "";
  }
}

export async function POST(request: Request) {
  try {
    const requireAuth = process.env.CHATBOT_REQUIRE_AUTH !== "false";

    if (requireAuth) {
      const session = await auth.api.getSession({
        headers: await headers(),
      });

      if (!session) {
        return NextResponse.json(
          { error: "Please log in to use the Lenden assistant." },
          { status: 401 }
        );
      }
    } else if (isRateLimited(clientKey(request))) {
      return NextResponse.json(
        { error: "Too many messages right now. Please wait a minute and try again." },
        { status: 429 }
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
      .map((item) => ({
        role: item.role,
        content: item.content.trim().slice(0, 2000),
      }))
      .filter((item) => item.content.length > 0);

    if (!messages.length || messages[messages.length - 1].role !== "user") {
      return NextResponse.json({ error: "Please send a valid message." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("Chat API error: GEMINI_API_KEY is missing");
      return NextResponse.json(
        { error: "The assistant is not configured yet. Please contact support@lenden.com." },
        { status: 500 }
      );
    }

    const liveListings = await getLiveListingsContext();
    const conversation = messages
      .map((message) => {
        const speaker = message.role === "assistant" ? "Assistant" : "Visitor";
        return `${speaker}: ${message.content}`;
      })
      .join("\n\n");

    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.interactions.create({
      model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
      system_instruction: buildSystemInstruction(liveListings),
      input: conversation,
      store: false,
      generation_config: {
        max_output_tokens: 700,
        thinking_level: "low",
      },
    });

    const reply =
      (result.output_text || "").trim() ||
      "Sorry, I could not generate a reply right now. Please try again or contact support@lenden.com.";

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Chat API error:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: "Sorry, the assistant is unavailable right now. Please try again shortly." },
      { status: 500 }
    );
  }
}
