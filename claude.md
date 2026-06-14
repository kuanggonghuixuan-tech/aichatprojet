# 项目说明

这是一个面向美国用户的单页 Web 工具:用户粘贴想发给伴侣的气话,
AI 改写成保留本意但去掉攻击性的版本,引导用户留邮箱进 waitlist。
详细需求见 BRIEF.md,以它为准。

# 沟通方式

- 始终用中文与我交流,代码注释用中文
- 页面上的用户可见文案一律用中文,且必须与 BRIEF.md 中的文案逐字一致,不要自行润色
- 我是非技术背景的创始人:做技术决策时用一两句话解释为什么,不要堆术语

# 工作方式

- 严格按 BRIEF.md 第八章的任务清单分步执行,每步完成后停下来等我验收,
  不要自作主张提前做后面的任务
- 改动前先简述方案,确认后再写代码
- 每完成一步,告诉我如何在本地或线上验证

# 技术栈(固定,不许替换或新增框架)

- Next.js (App Router) + Tailwind CSS + TypeScript
- Supabase / Vercel / Anthropic API / Vercel Analytics

# 红线(任何时候不得违反)

- 用户输入的消息原文绝不存储、绝不写日志、绝不入库
- ANTHROPIC_API_KEY 等密钥只放服务端环境变量,绝不出现在前端代码、
  浏览器请求或 git 提交中
- 全站文案禁止出现:therapy、counseling、psychotherapy、
  mental health treatment、diagnosis
- /admin 后台必须有密码保护

# 常用命令

- 本地开发:npm run dev
- 构建检查:npm run build