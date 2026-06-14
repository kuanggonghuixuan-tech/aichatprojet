import { NextResponse } from "next/server";
import { withStore } from "@/lib/store";

export const dynamic = "force-dynamic";

// 清空全部对话数据，方便反复测试（保留 systemPrompt）。BRIEF 第五章。
async function reset() {
  await withStore((store) => {
    store.shared = [];
    store.coachA = [];
    store.coachB = [];
  });
  return NextResponse.json({ ok: true });
}

export async function GET() {
  return reset();
}

export async function POST() {
  return reset();
}
