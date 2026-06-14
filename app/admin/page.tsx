"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const PROMPT_LABELS = [
  {
    key: "promptDraft" as const,
    title: "Prompt A · 改写草稿",
    desc: "触发时机：用户在【我的消息】框输入并点击「AI 改写建议」",
  },
  {
    key: "promptReceived" as const,
    title: "Prompt B · 分析对方消息",
    desc: "触发时机：【对方消息】框收到新消息时自动触发",
  },
  {
    key: "promptChat" as const,
    title: "Prompt C · 与用户对话",
    desc: "触发时机：用户在【AI 辅导】框下方输入栏主动发消息",
  },
];

type Prompts = {
  promptDraft: string;
  promptReceived: string;
  promptChat: string;
};

export default function AdminPage() {
  const [prompts, setPrompts] = useState<Prompts>({
    promptDraft: "",
    promptReceived: "",
    promptChat: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/prompt")
      .then((r) => r.json())
      .then((d: Prompts) =>
        setPrompts({
          promptDraft: d.promptDraft ?? "",
          promptReceived: d.promptReceived ?? "",
          promptChat: d.promptChat ?? "",
        }),
      )
      .catch(() => setStatus("加载失败"))
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prompts),
      });
      setStatus(res.ok ? "已保存，立即对后续辅导生效。" : "保存失败");
    } catch {
      setStatus("保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function resetData() {
    if (!confirm("清空 A/B 双方的全部对话数据？（Prompt 会保留）")) return;
    const res = await fetch("/api/reset", { method: "POST" });
    setStatus(res.ok ? "对话数据已清空。" : "清空失败");
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">后台 · AI Prompt 管理</h1>
        <Link href="/" className="text-sm text-slate-500 underline hover:text-slate-700">
          返回首页
        </Link>
      </div>
      <p className="mt-2 text-sm text-slate-600">
        三种触发场景各用独立 Prompt，修改保存后立即生效，无需重启。
      </p>

      <div className="mt-6 space-y-8">
        {PROMPT_LABELS.map(({ key, title, desc }) => (
          <div key={key}>
            <div className="mb-1 text-sm font-medium text-slate-800">{title}</div>
            <div className="mb-2 text-xs text-slate-500">{desc}</div>
            <textarea
              value={prompts[key]}
              onChange={(e) => setPrompts((p) => ({ ...p, [key]: e.target.value }))}
              disabled={loading}
              spellCheck={false}
              rows={10}
              className="w-full resize-y rounded-lg border border-slate-300 bg-white p-3 font-mono text-sm leading-relaxed focus:border-slate-500 focus:outline-none disabled:bg-slate-50"
              placeholder={loading ? "加载中…" : ""}
            />
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={save}
          disabled={saving || loading}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          {saving ? "保存中…" : "保存全部"}
        </button>
        <button
          onClick={resetData}
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:border-slate-400"
        >
          清空对话数据
        </button>
        {status && <span className="text-sm text-slate-600">{status}</span>}
      </div>
    </main>
  );
}
