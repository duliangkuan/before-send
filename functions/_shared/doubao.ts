import { REPLY_TONES, type AnalyzeRequest, type ReplyOption } from './types'
import { buildSpeakSystemPrompt, buildChatPrompt } from './prompt'
import { pickBest } from './reply-score'

const ENDPOINT = 'https://ark.cn-beijing.volces.com/api/v3/chat/completions'

/**
 * 一次分析同时发两版，温度一低一高，按 reply-score 的可判定指标挑更好的那版。
 *
 * 为什么：同一段聊天跑两遍，质量能差一个档（实测案例4 一次收尾一次接住）。
 * 并行发两版不增加等待时间（总耗时取较慢那版），只多花一份 token。
 * 温度从原来的 0.8 降到 0.55 / 0.75，是为了压方差 —— 0.8 那档偶尔会写出
 * 「稳妥的代价是对话中断」这种自相矛盾的东西。
 */
const TEMPERATURES = [0.55, 0.75]

export class SpeakError extends Error {
  readonly kind: 'config' | 'upstream' | 'parse'
  constructor(message: string, kind: 'config' | 'upstream' | 'parse') {
    super(message)
    this.kind = kind
  }
}

export interface SpeakResult {
  replies: ReplyOption[]
  trap: { content: string; why: string }
}

function safeJson(text: string): unknown {
  let t = text.trim()
  const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fenced) t = fenced[1].trim()
  const s = t.indexOf('{')
  const e = t.lastIndexOf('}')
  if (s >= 0 && e > s) t = t.slice(s, e + 1)
  try {
    return JSON.parse(t)
  } catch {
    return null
  }
}

/**
 * 从豆包的返回里抽出 replies 和 trap。
 * 豆包的 cost 字段可能缺失 —— 缺了就补一句占位，不让整条结果作废。
 */
export function parseSpeakResult(raw: unknown): SpeakResult | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>

  if (!Array.isArray(o.replies) || o.replies.length < 3) return null

  const replies: ReplyOption[] = []
  for (const item of o.replies) {
    if (!item || typeof item !== 'object') return null
    const r = item as Record<string, unknown>
    const tone = typeof r.tone === 'string' ? r.tone : ''
    const content = typeof r.content === 'string' ? r.content.trim() : ''
    const cost = typeof r.cost === 'string' ? r.cost.trim() : ''
    if (!REPLY_TONES.includes(tone as (typeof REPLY_TONES)[number])) return null
    if (!content) return null
    replies.push({ tone, content, cost: cost || '（这条的影响模型没写出来）' })
  }

  const trapRaw = o.trap as Record<string, unknown> | undefined
  if (!trapRaw || typeof trapRaw.content !== 'string' || typeof trapRaw.why !== 'string') {
    return null
  }

  // 保证三档齐全
  const have = new Set(replies.map((r) => r.tone))
  for (const tone of REPLY_TONES) {
    if (!have.has(tone)) return null
  }

  return {
    replies: replies.slice(0, 3),
    trap: { content: trapRaw.content.trim(), why: trapRaw.why.trim() },
  }
}

async function callDoubao(
  apiKey: string,
  model: string,
  req: AnalyzeRequest,
  temperature: number,
): Promise<SpeakResult> {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: buildSpeakSystemPrompt(req) },
        { role: 'user', content: buildChatPrompt(req.chat) },
      ],
      temperature,
      max_tokens: 1200,
    }),
    signal: AbortSignal.timeout(30_000),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new SpeakError(`豆包返回 ${res.status}：${text.slice(0, 300)}`, 'upstream')
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: unknown } }[]
  }
  const content = data.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) {
    throw new SpeakError('豆包返回内容为空', 'upstream')
  }

  const parsed = parseSpeakResult(safeJson(content))
  if (!parsed) throw new SpeakError('豆包输出不符合结构', 'parse')
  return parsed
}

/**
 * 让豆包写三条回复和那条「千万别这么回」。
 * 用一个对中文口语做过强化的模型（doubao-seed-character），
 * 目的是让写出来的话能直接复制发出去。
 */
export async function speak(
  apiKey: string | undefined,
  model: string | undefined,
  req: AnalyzeRequest,
): Promise<SpeakResult> {
  if (!apiKey) throw new SpeakError('没有配置 ARK_API_KEY', 'config')
  if (!model) throw new SpeakError('没有配置 ARK_MODEL', 'config')

  const settled = await Promise.allSettled(
    TEMPERATURES.map((t) => callDoubao(apiKey, model, req, t)),
  )

  const candidates: SpeakResult[] = []
  for (const s of settled) {
    if (s.status === 'fulfilled') candidates.push(s.value)
  }

  if (candidates.length === 0) {
    // 两版全挂：把第一个错误抛出去，让 analyze-core 走 DeepSeek 降级。
    const first = settled.find((s) => s.status === 'rejected')
    if (first && first.status === 'rejected') throw first.reason
    throw new SpeakError('豆包两版都没解析出来', 'parse')
  }

  const { best, score, issues } = pickBest(candidates, req.chat)
  if (issues.length) {
    console.log(`[doubao] 选中 ${score} 分那版，扣分项：`, issues.join('；'))
  }
  return best
}
