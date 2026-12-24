import { GoogleGenAI } from "@google/genai";
import { buildLiveListingsContext, buildSystemInstruction } from "./context.js";
import { httpError } from "../../utils/helpers.js";

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const rateBuckets = new Map();

function isRateLimited(key) {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > MAX_REQUESTS_PER_WINDOW;
}

function normalizeMessages(input) {
  return (Array.isArray(input) ? input : [])
    .filter(
      (item) =>
        Boolean(item) &&
        typeof item === "object" &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
    )
    .slice(-12)
    .map((item) => ({ role: item.role, content: item.content.trim().slice(0, 2000) }))
    .filter((item) => item.content.length > 0);
}

export async function chatHandler(req, res) {
  if (isRateLimited(`user:${req.userId}`)) {
    throw httpError(429, "Too many messages right now. Please wait a minute and try again.");
  }

  const messages = normalizeMessages(req.body?.messages);
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    throw httpError(400, "Please send a valid message.");
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw httpError(503, "The assistant is not configured yet. Please contact support@lenden.com.");
  }

  const liveListings = await buildLiveListingsContext();
  const conversation = messages
    .map((message) => `${message.role === "assistant" ? "Assistant" : "Visitor"}: ${message.content}`)
    .join("\n\n");

  try {
    const ai = new GoogleGenAI({ apiKey });
    const primaryModel = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
    const candidates = [primaryModel, "gemini-3.5-flash-lite"].filter(
      (model, index, list) => model && list.indexOf(model) === index
    );
    let reply = "";
    let lastError = null;

    for (const model of candidates) {
      try {
        const result = await withTimeout(
          ai.interactions.create({
            model,
            system_instruction: buildSystemInstruction(liveListings),
            input: conversation,
            store: false,
            generation_config: {
              max_output_tokens: 700,
              thinking_level: "minimal",
            },
          }),
          30000
        );
        reply = (result.output_text || "").trim();
        if (reply) break;
      } catch (error) {
        lastError = error;
      }
    }

    if (!reply && lastError) {
      throw lastError;
    }

    res.json({
      reply:
        reply ||
        "Sorry, I could not generate a reply right now. Please try again or contact support@lenden.com.",
    });
  } catch (error) {
    console.error("Chat API error:", error instanceof Error ? error.message : error);
    throw httpError(502, "Sorry, the assistant is unavailable right now. Please try again shortly.");
  }
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("AI provider timed out")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
