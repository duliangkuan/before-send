# 看山鉴 · before-send

> 一叶知秋，一言鉴心。在他那句话里，看见你没看见的那一层。

**发出去之前，先看看对方会怎么接。**

线上地址：https://send.easycc.xyz

---

## 它解决什么

对方发来一句「哦」。你不确定他是真没事、还是在生气。

于是你去知乎搜「男朋友回哦是什么意思」，翻到三年前的高赞回答，看完还是不确定——**问题不在于没有答案，而在于答案太散、太泛、不对应你面前这一句。**

看山鉴做的事：把你手里这段具体的对话贴进来，给出

1. **TA 这句话在干什么**（一句判定 + 依据哪几个字）
2. **TA 现在的情绪**（打分的强弱，不是一个词）
3. **三条回复**：稳妥 / 主动 / 降温，各有一条完整可直接发的
4. **一条「千万别这么回」**，以及它会炸在哪

最后那一下还是你自己按。**不做代发。**

---

## 三步试用

1. 打开 https://send.easycc.xyz
2. 左侧「演示模式」——里面有四段现成的对话，点任意一段直接看结果（不消耗模型）
3. 或者「聊天模式」→ 新建一段关系 → 贴你自己的聊天记录 → 点「看看该怎么回」

支持文字粘贴、Ctrl+V 粘贴截图、上传截图三种输入。

---

## 技术栈

| 层 | 用什么 |
|---|---|
| 前端 | React 19 + TypeScript + Vite 6 + Tailwind CSS v4 |
| 本地存储 | IndexedDB（Dexie）——关系、画像、分析历史全部存在浏览器里，无账号、无云端库 |
| API | Vercel Edge Functions（`api/`），与本地 Fastify 服务（`server/`）共用 `functions/_shared/` 逻辑 |
| 判断模型 | DeepSeek `deepseek-chat`（结构化 JSON 输出） |
| 说话模型 | 豆包 `doubao-seed-character`（双温度 0.55 / 0.75 生成两版后择优） |
| 视觉模型 | DeepSeek `deepseek-flash`（截图识图，不用 OCR） |
| 内容检索 | 知乎开放平台（先按关系硬筛，再按目的软排） |

判断与说话**并行发起**；豆包失败自动降级为 DeepSeek，分析不会因此失败。

---

## 本地运行

```bash
npm install
cp env.example .env      # 填入 DeepSeek / 豆包 / 知乎的 key
npm run dev:all          # 前端 5173 + 本地 API 3001
```

浏览器打开 http://localhost:5173 。

其他命令：

```bash
npm run build     # 生产构建（内部会先跑 tsc --noEmit）
npm run preview   # 预览构建产物
```

---

## 目录

```
src/
  components/      界面（Shell 侧栏外壳、AnalyzeSheet 分析流程、HistoryPage 历史…）
  db/              Dexie 定义与读写
  data/            演示模式的四段预设案例
  shared/          前后端共用的类型与提示词拼装
functions/_shared/ 判断段、说话段、检索、评分、守卫
api/               Vercel Edge Functions
server/            本地 Fastify 服务（与 api/ 逻辑同源）
docs/              产品说明计划书
```

---

## 产品说明计划书

见 [docs/产品说明计划书.md](docs/产品说明计划书.md)：核心创作思路、技术实现方案、与知乎社区生态的契合度、场景价值，以及一份「明确不做什么」的边界清单。

---

*知乎黑客松 S3 参赛作品*
