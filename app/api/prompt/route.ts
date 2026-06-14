import { NextRequest, NextResponse } from "next/server";
import { readStore, withStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await readStore();
  return NextResponse.json({
    promptDraft: store.promptDraft,
    promptReceived: store.promptReceived,
    promptChat: store.promptChat,
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    promptDraft?: string;
    promptReceived?: string;
    promptChat?: string;
  };

  const { promptDraft, promptReceived, promptChat } = body;

  if (!promptDraft?.trim() && !promptReceived?.trim() && !promptChat?.trim()) {
    return NextResponse.json({ error: "at least one prompt required" }, { status: 400 });
  }

  await withStore((store) => {
    if (promptDraft?.trim()) store.promptDraft = promptDraft.trim();
    if (promptReceived?.trim()) store.promptReceived = promptReceived.trim();
    if (promptChat?.trim()) store.promptChat = promptChat.trim();
  });

  return NextResponse.json({ ok: true });
}
