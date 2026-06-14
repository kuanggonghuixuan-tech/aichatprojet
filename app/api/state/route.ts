import { NextRequest, NextResponse } from "next/server";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

// 轮询接口：按用户身份只返回其有权看到的数据（BRIEF 第六章 隐私隔离）
// A → shared + 自己的 coachA；B → shared + 自己的 coachB。绝不返回对方的私密辅导内容。
export async function GET(req: NextRequest) {
  const user = req.nextUrl.searchParams.get("user");
  const store = await readStore();

  if (user === "A") {
    return NextResponse.json({ shared: store.shared, coach: store.coachA });
  }
  if (user === "B") {
    return NextResponse.json({ shared: store.shared, coach: store.coachB });
  }
  return NextResponse.json({ error: "invalid user" }, { status: 400 });
}
