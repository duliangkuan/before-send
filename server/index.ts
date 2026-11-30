import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import type { AnalyzeRequest } from '../src/shared/analyze'
import { runAnalyze } from '../functions/_shared/analyze-core'
import { filterHitsByRelation } from '../functions/_shared/relation-filter'
import { AnalyzeError } from '../functions/_shared/deepseek'
import { VISION_SYSTEM, VISION_USER, parseVisionResult } from '../functions/_shared/vision'
import { ZhihuError, searchZhihu } from './providers/zhihu'

const app = Fastify({ logger: false })

await app.register(cors, { origin: true })

/**
 * 极简内存限流：按 IP 每分钟限次数。
 * 部署到公网后，/api/search 烧的是知乎额度、/api/analyze 烧的是我的钱，
 * 没有这一层等于谁都能拿去用。
 */
const buckets = new Map<string, { n: number; reset: number }>()

function allow(ip: string, max: number): boolean {
  const now = Date.now()
  const rec = buckets.get(ip)
  if (!rec || now > rec.reset) {
    buckets.set(ip, { n: 1, reset: now + 60_000 })
    return true
  }
  if (rec.n >= max) return false
  rec.n += 1
  return true
}

app.get('/api/health', async () => ({
  ok: true,
  hasDeepSeekKey: Boolean(process.env.DEEPSEEK_API_KEY),
  hasArkKey: Boolean(process.env.ARK_API_KEY),
  hasZhihuSecret: Boolean(process.env.ZHIHU_ACCESS_SECRET),
  judgeModel: 'deepseek-chat',
  speakModel: process.env.ARK_MODEL ?? '(未配置，将降级用 DeepSeek)',
}))

app.get<{ Querystring: { q?: string; count?: string; relation?: string; goal?: string } }>(
  '/api/search',
  async (request, reply) => {
    if (!allow(`search:${request.ip}`, 20)) {
      return reply.code(429).send({ hits: [], note: '查得太快了，等一分钟再试。' })
    }

    const q = (request.query.q ?? '').trim()
    if (!q) {
      return reply.code(400).send({ hits: [], note: '没有搜索词。' })
    }

    const count = Number(request.query.count ?? 3)
    const relation = (request.query.relation ?? '').trim()
    const goal = (request.query.goal ?? '').trim()

    try {
      const found = await searchZhihu(q, Number.isFinite(count) ? count : 3)
      if (found.length === 0) {
        return { hits: [], note: '没搜到相关的知乎内容，换个说法再试。' }
      }
      // 关键词带了关系也可能被拖到别的关系的贴上，结果侧再筛一遍。
      const { hits, dropped } = filterHitsByRelation(found, relation, goal)
      if (hits.length === 0) {
        return {
          hits: [],
          note:
            dropped > 0
              ? `知乎上这几条都是别的关系的讨论，跟「${relation}」不合适，先不给你了。`
              : '没搜到相关的知乎内容。',
        }
      }
      return { hits }
    } catch (err) {
      if (err instanceof ZhihuError) {
        // 拿不到出处不该让整个分析崩掉：回 200 + 一句人话，界面降级显示。
        let note = '知乎那边暂时拿不到出处。'
        if (err.kind === 'config') {
          note = '没读到知乎的密钥，检查 .env 后重启服务。'
        } else if (/20001/.test(err.message)) {
          note = '知乎密钥没通过，去开放平台确认一下。'
        } else if (/30001|30002/.test(err.message)) {
          note = '知乎额度用完了，或者调用太频繁。'
        } else if (/30003/.test(err.message)) {
          note = '知乎风控拦了这次请求，等一会儿再试。'
        }
        return { hits: [], note }
      }
      return { hits: [], note: '服务器内部错误。' }
    }
  },
)

app.post<{ Body: Partial<AnalyzeRequest> }>('/api/analyze', async (request, reply) => {
  if (!allow(`analyze:${request.ip}`, 10)) {
    return reply.code(429).send({ error: '分析得太频繁了，等一分钟再试。' })
  }

  const body = request.body ?? {}
  const chat = typeof body.chat === 'string' ? body.chat.trim() : ''

  if (chat.length < 4) {
    return reply.code(400).send({ error: '聊天记录太短了，至少贴两句话。' })
  }
  if (chat.length > 4000) {
    return reply.code(400).send({ error: '太长了一次看不完，贴最近二十来条就够。' })
  }
  if (!body.contact || !body.profile) {
    return reply.code(400).send({ error: '请求里缺关系卡或画像。' })
  }

  try {
    const result = await runAnalyze(
      {
        DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY,
        ARK_API_KEY: process.env.ARK_API_KEY,
        ARK_MODEL: process.env.ARK_MODEL,
      },
      {
        chat,
        contact: body.contact,
        profile: body.profile,
      },
    )
    return result
  } catch (err) {
    if (err instanceof AnalyzeError) {
      let message = '模型那边出问题了，稍后再试。'
      if (err.kind === 'config') {
        message = '服务器没读到 DeepSeek 的 Key，检查 .env 后重启服务。'
      } else if (err.kind === 'parse') {
        message = '模型这次没按格式回答，再点一次通常就好了。'
      } else if (/401|403/.test(err.message)) {
        message = 'DeepSeek 说这个 Key 不对，去平台确认一下。'
      } else if (/402|余额|insufficient/i.test(err.message)) {
        message = 'DeepSeek 账户余额不足。'
      } else if (/429|rate/i.test(err.message)) {
        message = '调用太频繁了，等几秒再试。'
      } else if (/连不上模型服务|fetch failed|ENOTFOUND|EAI_AGAIN|timeout|aborted/i.test(err.message)) {
        message = '连不上模型服务，检查一下网络，再试一次。'
      }
      return reply.code(502).send({ error: message, detail: err.message })
    }
    return reply.code(500).send({ error: '服务器内部错误。' })
  }
})

/**
 * 读聊天截图：交给 deepseek-flash 的视觉能力，直接返回「谁说了什么」。
 * 不自己算坐标 —— 模型看得懂气泡在左还是右，也看得懂表情包。
 */
app.post<{ Body: { image?: string } }>('/api/parse-chat', async (request, reply) => {
  if (!allow(`parse:${request.ip}`, 15)) {
    return reply.code(429).send({ error: '读图太频繁了，等一分钟再试。' })
  }

  const key = process.env.DEEPSEEK_API_KEY
  if (!key) {
    return reply.code(500).send({ error: '服务器没读到 DeepSeek 的 Key，检查 .env 后重启。' })
  }

  const image = typeof request.body?.image === 'string' ? request.body.image : ''
  if (!image.startsWith('data:image/')) {
    return reply.code(400).send({ error: '缺少图片数据。' })
  }
  if (image.length > 7_000_000) {
    return reply.code(400).send({ error: '截图太大了，压缩一下再传。' })
  }

  try {
    const upstream = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'deepseek-flash',
        messages: [
          { role: 'system', content: VISION_SYSTEM },
          {
            role: 'user',
            content: [
              { type: 'text', text: VISION_USER },
              { type: 'image_url', image_url: { url: image, detail: 'high' } },
            ],
          },
        ],
        temperature: 0,
        max_tokens: 4000,
      }),
    })

    if (!upstream.ok) {
      const detail = await upstream.text()
      let message = '读图服务出问题了，稍后再试。'
      if (/401|403/.test(String(upstream.status))) {
        message = 'DeepSeek 说这个 Key 不对。'
      } else if (/402/.test(String(upstream.status))) {
        message = 'DeepSeek 账户余额不足。'
      } else if (/429/.test(String(upstream.status))) {
        message = '调用太频繁了，等几秒再试。'
      }
      return reply.code(502).send({ error: message, detail: detail.slice(0, 300) })
    }

    const data = (await upstream.json()) as {
      choices?: {
        message?: { content?: string; reasoning_content?: string }
        finish_reason?: string
      }[]
    }
    const choice = data.choices?.[0]
    const raw = choice?.message?.content ?? ''
    const messages = parseVisionResult(raw)

    if (messages.length === 0) {
      // 解析空了，把关键信息打出来——不然只能靠猜。
      console.log('[parse-chat] 没解析出消息')
      console.log('[parse-chat] finish_reason =', choice?.finish_reason)
      console.log('[parse-chat] content 长度 =', raw.length)
      console.log('[parse-chat] reasoning 长度 =', (choice?.message?.reasoning_content ?? '').length)
      console.log('[parse-chat] content 内容：', raw.slice(0, 1500))
      return reply
        .code(422)
        .send({ error: '图里的聊天没读出来。换一张更清晰的截图，或者直接粘贴文字。' })
    }

    return { messages }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '未知错误'
    return reply.code(502).send({ error: '连不上读图服务，检查网络后再试。', detail: msg })
  }
})

const port = Number(process.env.PORT ?? 3001)
await app.listen({ port, host: '127.0.0.1' })
console.log(`[api] ready on http://127.0.0.1:${port}`)
