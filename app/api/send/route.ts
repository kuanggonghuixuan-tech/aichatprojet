import { NextRequest } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { readStore, withStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const MODEL = "deepseek-chat";
const DEEPSEEK_BASE_URL = "https://api.deepseek.com/anthropic";

export type Trigger = "draft" | "received" | "chat";

export async function POST(req: NextRequest) {
  const {
    user,
    text,
    trigger = "draft",
  } = (await req.json()) as { user?: string; text?: string; trigger?: Trigger };

  if ((user !== "A" && user !== "B") || !text || !text.trim()) {
    return new Response("invalid request", { status: 400 });
  }
  const side = user as "A" | "B";
  const draft = text.trim();

  await withStore((store) => {
    const coach = side === "A" ? store.coachA : store.coachB;
    coach.push({ id: crypto.randomUUID(), role: "user", text: draft, ts: Date.now(), trigger });
  });

  const store = await readStore();
  const coach = side === "A" ? store.coachA : store.coachB;

  const sharedContext = store.shared.length
    ? store.shared.map((m) => `${m.from}: ${m.text}`).join("\n")
    : "(no shared messages yet)";

  // 根据触发类型选择对应 prompt
  const basePrompt =
    trigger === "draft"
      ? store.promptDraft
      : trigger === "received"
        ? store.promptReceived
        : store.promptChat;

  const system = `${basePrompt}

## Shared conversation so far (the user you are coaching is "${side}")
${sharedContext}`;

  const messages: Anthropic.MessageParam[] = coach.map((m) => ({
    role: m.role,
    content: m.text,
  }));

  const client = new Anthropic({
    apiKey: process.env.DEEPSEEK_API_KEY,
    baseURL: DEEPSEEK_BASE_URL,
  });
  const encoder = new TextEncoder();
  let full = "";

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const aStream = client.messages.stream({
          model: MODEL,
          max_tokens: 2048,
          system,
          messages,
        });

        for await (const event of aStream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            full += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        await aStream.finalMessage();
      } catch (err) {
        console.error("[/api/send] error:", err);
        controller.enqueue(encoder.encode("\n[[ERROR]]"));
      } finally {
        controller.close();
        if (full.trim()) {
          await withStore((s) => {
            const c = side === "A" ? s.coachA : s.coachB;
            c.push({
              id: crypto.randomUUID(),
              role: "assistant",
              text: full,
              ts: Date.now(),
            });
          });
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
