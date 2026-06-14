"use client";

import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";

type Side = "A" | "B";
type Trigger = "draft" | "received" | "chat";
type SharedMsg = { id: string; from: Side; text: string; ts: number };
type CoachMsg = {
  id: string;
  role: "user" | "assistant";
  text: string;
  ts: number;
  trigger?: Trigger;
};

const REWRITE_RE = /<rewrite>([\s\S]*?)<\/rewrite>/i;

function extractRewrite(text: string): string | null {
  const m = text.match(REWRITE_RE);
  return m ? m[1].trim() : null;
}

/** 贴底自动跟随：用户向上滚开后不再强制拉回 */
function useStickToBottom(deps: DependencyList) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);

  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }, []);

  useEffect(() => {
    if (stickRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { scrollRef, bottomRef, onScroll };
}

export default function ConflictView({ user }: { user: Side }) {
  const other: Side = user === "A" ? "B" : "A";

  const [shared, setShared] = useState<SharedMsg[]>([]);
  const [coach, setCoach] = useState<CoachMsg[]>([]);
  const [draft, setDraft] = useState("");     // 左框：发给 AI 的输入
  const [outDraft, setOutDraft] = useState(""); // 中框底部：可编辑后发给对方的内容

  const [busy, setBusy] = useState(false);
  const [pendingUser, setPendingUser] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState("");
  const [error, setError] = useState(false);

  const busyRef = useRef(false);
  busyRef.current = busy;

  // 自动触发：记录已处理的对方消息 id，避免重复触发
  const seenOtherIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  // 已用于填充"发给对方"框的最近一条 AI 回复 id
  const lastFilledRef = useRef<string | null>(null);

  const left = useStickToBottom([coach, pendingUser]);
  const center = useStickToBottom([coach, streamingText]);
  const right = useStickToBottom([shared]);

  // ---------- refresh ----------
  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/state?user=${user}`);
      if (!res.ok) return;
      const data = (await res.json()) as { shared: SharedMsg[]; coach: CoachMsg[] };
      setShared(data.shared);
      if (!busyRef.current) setCoach(data.coach);
    } catch {
      /* 轮询失败静默重试 */
    }
  }, [user]);

  // ---------- send（发给 AI） ----------
  const send = useCallback(
    async (text: string, trigger: Trigger) => {
      const t = text.trim();
      if (!t || busyRef.current) return;

      setBusy(true);
      setError(false);
      setStreamingText("");
      // received 是对方的话，不在"我的输入"框里冒泡
      setPendingUser(trigger === "received" ? null : t);

      try {
        const res = await fetch("/api/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user, text: t, trigger }),
        });
        if (!res.ok || !res.body) {
          setError(true);
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          let chunk = decoder.decode(value, { stream: true });
          if (chunk.includes("[[ERROR]]")) {
            setError(true);
            chunk = chunk.replace("[[ERROR]]", "");
          }
          acc += chunk;
          setStreamingText(acc);
        }
      } catch {
        setError(true);
      } finally {
        setBusy(false);
        setPendingUser(null);
        setStreamingText("");
        refresh();
      }
    },
    [user, refresh],
  );

  // ---------- publish（发给对方） ----------
  async function publish(text: string) {
    const t = text.trim();
    if (!t) return;
    await fetch("/api/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user, text: t }),
    });
    refresh();
  }

  // ---------- 自动触发：对方新消息 → AI 分析 ----------
  useEffect(() => {
    const fromOther = shared.filter((m) => m.from === other);

    if (!initializedRef.current) {
      initializedRef.current = true;
      fromOther.forEach((m) => seenOtherIdsRef.current.add(m.id));
      return;
    }

    for (const msg of fromOther) {
      if (!seenOtherIdsRef.current.has(msg.id)) {
        seenOtherIdsRef.current.add(msg.id);
        if (!busyRef.current) send(msg.text, "received");
      }
    }
  }, [shared, other, send]);

  // ---------- AI 给出新回复 → 自动填入"发给对方"框 ----------
  useEffect(() => {
    if (busy) return;
    const last = coach[coach.length - 1];
    if (last && last.role === "assistant" && lastFilledRef.current !== last.id) {
      const rw = extractRewrite(last.text);
      if (rw) {
        lastFilledRef.current = last.id;
        setOutDraft(rw);
      }
    }
  }, [coach, busy]);

  // ---------- 轮询 ----------
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 2000);
    return () => clearInterval(t);
  }, [refresh]);

  const lastUserDraft =
    [...coach].reverse().find((m) => m.role === "user")?.text ?? null;

  // 左框：只显示我自己发给 AI 的输入（排除"对方消息自动触发"产生的条目）
  const myInputs = coach.filter(
    (m) => m.role === "user" && m.trigger !== "received",
  );
  const aiReplies = coach.filter((m) => m.role === "assistant");

  /* ===== 左框：我的输入 → AI ===== */
  const inputColumn = (
    <section className="flex h-full min-h-0 flex-col border-r border-slate-200 bg-white">
      <ColHeader title={`我的输入（${user}）`} subtitle="写给 AI，帮你把话说好。对象始终是 AI。" />
      <div
        ref={left.scrollRef}
        onScroll={left.onScroll}
        className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4 space-y-2"
      >
        {myInputs.length === 0 && !pendingUser && (
          <p className="text-sm text-slate-400">在下方写下你想说的话，发给 AI。</p>
        )}
        {myInputs.map((m) => (
          <div key={m.id} className="flex justify-end">
            <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-slate-900 px-3 py-2 text-sm text-white">
              {m.text}
            </div>
          </div>
        ))}
        {pendingUser && (
          <div className="flex justify-end">
            <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-slate-900/70 px-3 py-2 text-sm text-white">
              {pendingUser}
            </div>
          </div>
        )}
        <div ref={left.bottomRef} />
      </div>
      <div className="border-t border-slate-200 p-3 space-y-2">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="写下你想对对方说的话…（⌘/Ctrl+Enter 发送）"
          disabled={busy}
          rows={3}
          className="w-full resize-none rounded-md border border-slate-300 p-2.5 text-sm focus:border-slate-500 focus:outline-none disabled:bg-slate-50"
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              send(draft, "draft");
              setDraft("");
            }
          }}
        />
        <button
          onClick={() => {
            send(draft, "draft");
            setDraft("");
          }}
          disabled={busy || !draft.trim()}
          className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
        >
          {busy ? "AI 思考中…" : "发送"}
        </button>
      </div>
    </section>
  );

  /* ===== 中框：AI 交流口 + 可编辑「发给对方」 ===== */
  const aiColumn = (
    <section className="flex h-full min-h-0 flex-col border-r border-slate-200 bg-slate-50">
      <ColHeader title="AI 交流" subtitle="AI 的回应只有你看得到。下方是建议发给对方的话，可修改后发送。" />
      <div
        ref={center.scrollRef}
        onScroll={center.onScroll}
        className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4 space-y-3"
      >
        {aiReplies.length === 0 && !busy && (
          <p className="text-sm text-slate-400">在左框发出内容后，AI 会在这里回应。</p>
        )}

        {aiReplies.map((m) => (
          <Bubble key={m.id} role="assistant">
            <AssistantContent text={m.text} />
          </Bubble>
        ))}

        {busy && (
          <Bubble role="assistant">
            {streamingText ? (
              <AssistantContent text={streamingText} />
            ) : (
              <span className="text-slate-400">…</span>
            )}
          </Bubble>
        )}

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            出错了，
            <button
              className="font-medium underline"
              onClick={() => lastUserDraft && send(lastUserDraft, "draft")}
            >
              点击重试
            </button>
          </div>
        )}

        <div ref={center.bottomRef} />
      </div>

      {/* 可编辑：发给对方 */}
      <div className="border-t border-slate-200 p-3 space-y-2">
        <div className="text-[11px] text-slate-500">建议发给对方（可修改）</div>
        <textarea
          value={outDraft}
          onChange={(e) => setOutDraft(e.target.value)}
          placeholder="AI 给出建议后会自动填入这里，你可以改写后再发…"
          rows={3}
          className="w-full resize-none rounded-md border border-emerald-300 bg-white p-2.5 text-sm focus:border-emerald-500 focus:outline-none"
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              publish(outDraft);
              setOutDraft("");
            }
          }}
        />
        <button
          onClick={() => {
            publish(outDraft);
            setOutDraft("");
          }}
          disabled={!outDraft.trim()}
          className="w-full rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
        >
          发给对方（{other}）
        </button>
      </div>
    </section>
  );

  /* ===== 右框：A↔B 对话（只读） ===== */
  const conversationColumn = (
    <section className="flex h-full min-h-0 flex-col bg-white">
      <ColHeader title={`${user} ↔ ${other} 对话`} subtitle="双方已发布的内容，只读。" />
      <div
        ref={right.scrollRef}
        onScroll={right.onScroll}
        className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4 space-y-2"
      >
        {shared.length === 0 && (
          <p className="text-sm text-slate-400">还没有任何对话。</p>
        )}
        {shared.map((m) => {
          const mine = m.from === user;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                  mine ? "bg-slate-900 text-white" : "bg-slate-200 text-slate-900"
                }`}
              >
                {m.text}
              </div>
            </div>
          );
        })}
        <div ref={right.bottomRef} />
      </div>
    </section>
  );

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2">
        <h1 className="text-sm font-semibold">
          用户 {user} 视角 · 对方是 {other}
        </h1>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <Link href={user === "A" ? "/2" : "/1"} className="underline hover:text-slate-700">
            切到 {user === "A" ? "/2（B）" : "/1（A）"}
          </Link>
          <Link href="/admin" className="underline hover:text-slate-700">
            /admin
          </Link>
        </div>
      </header>
      <div className="grid flex-1 grid-cols-3 grid-rows-1 overflow-hidden">
        {inputColumn}
        {aiColumn}
        {conversationColumn}
      </div>
    </div>
  );
}

/* ---------- 小组件 ---------- */

function ColHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="border-b border-slate-200 px-4 py-2">
      <div className="text-sm font-medium">{title}</div>
      <div className="text-[11px] text-slate-500">{subtitle}</div>
    </div>
  );
}

function Bubble({
  role,
  children,
}: {
  role: "user" | "assistant";
  children: React.ReactNode;
}) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
          isUser ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-900"
        }`}
      >
        <div className={`mb-0.5 text-[10px] uppercase ${isUser ? "opacity-60" : "text-slate-400"}`}>
          {isUser ? "你" : "AI"}
        </div>
        {children}
      </div>
    </div>
  );
}

function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown>{text}</ReactMarkdown>
    </div>
  );
}

function AssistantContent({ text }: { text: string }) {
  const m = text.match(REWRITE_RE);
  if (!m) return <Markdown text={text} />;

  const before = text.slice(0, m.index ?? 0).trim();
  const inside = m[1].trim();
  const after = text.slice((m.index ?? 0) + m[0].length).trim();

  return (
    <div className="space-y-2">
      {before && <Markdown text={before} />}
      <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2">
        <div className="mb-1 text-[10px] uppercase text-emerald-600">建议发给对方</div>
        <div className="whitespace-pre-wrap text-slate-900">{inside}</div>
      </div>
      {after && <Markdown text={after} />}
    </div>
  );
}
