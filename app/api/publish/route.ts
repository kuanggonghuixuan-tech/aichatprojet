import { NextRequest, NextResponse } from "next/server";
import { withStore } from "@/lib/store";

export const dynamic = "force-dynamic";

// 将某条消息发布到中间共享区（"发给对方" / "按原话发送" 都走这里）
export async function POST(req: NextRequest) {
  const { user, text } = (await req.json()) as { user?: string; text?: string };

  if ((user !== "A" && user !== "B") || !text || !text.trim()) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  await withStore((store) => {
    store.shared.push({
      id: crypto.randomUUID(),
      from: user,
      text: text.trim(),
      ts: Date.now(),
    });
  });

  return NextResponse.json({ ok: true });
}
