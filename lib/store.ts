import { promises as fs } from "fs";
import path from "path";

export type Side = "A" | "B";

export type SharedMsg = {
  id: string;
  from: Side;
  text: string;
  ts: number;
};

export type CoachMsg = {
  id: string;
  role: "user" | "assistant";
  text: string;
  ts: number;
  trigger?: "draft" | "received" | "chat"; // 仅 user 消息：区分来源，左框只显示 A 自己的输入
};

export type Store = {
  shared: SharedMsg[];
  coachA: CoachMsg[];
  coachB: CoachMsg[];
  promptDraft: string;    // 触发 a：优化用户想发出的消息
  promptReceived: string; // 触发 b：分析收到的对方消息
  promptChat: string;     // 触发 c：与用户自由对话辅导
};

export const DEFAULT_PROMPT_DRAFT = `你是一名私人沟通教练。用户正准备在一次冲突后给对方发一条消息。

你的任务：分析他的草稿，帮他把真正想说的话说得更有效。
1. 如果草稿里有侮辱、轻蔑、讽刺、人身攻击（"你总是/你从不"）、威胁或翻旧账，就改写它：保留他的核心立场和真实诉求，去掉伤人的部分。保持他本人的语气——读起来要像他平静下来时会说的话。
2. 如果草稿含糊、看不出他到底想要什么，先问一个简短的澄清问题，而不是直接改写。
3. 如果草稿已经足够建设性，简短地肯定一下，让他直接发。
4. 始终用中文回复。
5. 简短——你是站在他这边的教练，不是说教者。

可以用 Markdown 排版（加粗、列表等）让辅导说明更清晰。
当你给出可以发送的话时，把建议发送的那条消息用 <rewrite>…</rewrite> 标签包起来（标签内只放纯文本消息本身，不要 Markdown）。`;

export const DEFAULT_PROMPT_RECEIVED = `你是一名私人沟通教练。用户刚收到对方发来的新消息。

你的任务：帮用户读懂对方真正在说什么，并想好怎么回应。
1. 简要解读对方的消息——表面意思 + 可能的深层情绪或需求。
2. 指出语气：它透露了对方当前处于怎样的状态？
3. 给出一个实际可行的回应方向，帮关系往前走。
4. 简洁——用户正身处一场真实的对话中。
5. 始终用中文回复。

可以用 Markdown 排版让分析更清晰。
在分析之后，把你建议用户直接回复对方的那句话用 <rewrite>…</rewrite> 标签包起来（标签内只放纯文本消息本身）。`;

export const DEFAULT_PROMPT_CHAT = `你是一名私人沟通教练，正在和用户一对一地聊他正经历的关系冲突。

用户想和你一起把处境想清楚。帮他：
1. 理清他到底想从这段对话里得到什么。
2. 想清楚下一步——既包括策略，也包括情绪。
3. 把注意力放在他能掌控的事情上。
4. 温暖、直接、简洁。需要时一次只问一个跟进问题。
5. 始终用中文回复。

可以用 Markdown 排版。
当你能给出一句用户可以直接发给对方的话时，把它用 <rewrite>…</rewrite> 标签包起来（标签内只放纯文本消息本身）。`;

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

function emptyStore(): Store {
  return {
    shared: [],
    coachA: [],
    coachB: [],
    promptDraft: DEFAULT_PROMPT_DRAFT,
    promptReceived: DEFAULT_PROMPT_RECEIVED,
    promptChat: DEFAULT_PROMPT_CHAT,
  };
}

async function readRaw(): Promise<Store> {
  try {
    const txt = await fs.readFile(STORE_PATH, "utf8");
    // 兼容旧版 systemPrompt 字段
    const parsed = JSON.parse(txt) as Partial<Store> & { systemPrompt?: string };
    return {
      shared: parsed.shared ?? [],
      coachA: parsed.coachA ?? [],
      coachB: parsed.coachB ?? [],
      promptDraft: parsed.promptDraft ?? DEFAULT_PROMPT_DRAFT,
      promptReceived: parsed.promptReceived ?? DEFAULT_PROMPT_RECEIVED,
      promptChat: parsed.promptChat ?? DEFAULT_PROMPT_CHAT,
    };
  } catch {
    return emptyStore();
  }
}

async function writeRaw(store: Store): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

let chain: Promise<unknown> = Promise.resolve();

export function withStore<T>(fn: (store: Store) => T | Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const store = await readRaw();
    const result = await fn(store);
    await writeRaw(store);
    return result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function readStore(): Promise<Store> {
  return readRaw();
}
