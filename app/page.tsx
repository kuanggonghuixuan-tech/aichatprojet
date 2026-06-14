import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-semibold">双人冲突调解原型（本地 Demo）</h1>
      <p className="mt-3 text-slate-600">
        AI 坐在两个发生冲突的人中间，分别私下辅导双方，帮他们把话说到对方能听进去。
        在两个浏览器标签分别打开下面两个页面试用。
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link
          href="/1"
          className="rounded-lg border border-slate-300 bg-white p-5 transition hover:border-slate-400 hover:shadow"
        >
          <div className="text-lg font-medium">/1 — 用户 A 视角</div>
          <div className="mt-1 text-sm text-slate-500">A 的输入区 + A 的 AI 辅导 + 共享对话</div>
        </Link>
        <Link
          href="/2"
          className="rounded-lg border border-slate-300 bg-white p-5 transition hover:border-slate-400 hover:shadow"
        >
          <div className="text-lg font-medium">/2 — 用户 B 视角</div>
          <div className="mt-1 text-sm text-slate-500">共享对话 + B 的 AI 辅导 + B 的输入区</div>
        </Link>
      </div>

      <div className="mt-6">
        <Link href="/admin" className="text-sm text-slate-500 underline hover:text-slate-700">
          /admin — 修改 system prompt 的后台页
        </Link>
      </div>
    </main>
  );
}
