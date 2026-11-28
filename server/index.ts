import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import type { AnalyzeRequest } from '../src/shared/analyze'
import { AnalyzeError, analyze } from './providers/deepseek'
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
  hasZhihuSecret: Boolean(process.env.ZHIHU_ACCESS_SECRET),
  provider: process.env.PROVIDER ?? 'deepseek',
}))

app.get<{ Querystring: { q?: string; count?: string } }>(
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

    try {
      const hits = await searchZhihu(q, Number.isFinite(count) ? count : 3)
      if (hits.length === 0) {
        return { hits: [], note: '没搜到相关的知乎内容，换个说法再试。' }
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
    const result = await analyze({
      chat,
      contact: body.contact,
      profile: body.profile,
    })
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

const port = Number(process.env.PORT ?? 3001)
await app.listen({ port, host: '127.0.0.1' })
console.log(`[api] ready on http://127.0.0.1:${port}`)
