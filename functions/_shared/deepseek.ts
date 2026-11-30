import {
  INTENT_VERDICTS,
  type AnalyzeRequest,
  type EvidenceItem,
} from './types'
import { buildJudgeSystemPrompt, buildChatPrompt } from './prompt'

const ENDPOINT = 'https://api.deepseek.com/chat/completions'

export type FailKind = 'config' | 'upstream' | 'parse'

export class AnalyzeError extends Error {
  readonly kind: FailKind
  constructor(message: string, kind: FailKind) {
    super(message)
    this.kind = kind
  }
}

export interface JudgeResult {
  intent: { verdict: string; note: string }
  evidence: EvidenceItem[]
  signal: { emotion: string; strength: number }
  /** 拿去知乎搜的问题式短语；模型没给就空串，前端会退回模板拼。 */
  searchQuery: string
}

function safeJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
  try {
    return JSON.parse(cleaned)
  } catch {
    return null
  }
}

/** 校验判断三块。结构和说话两块无关，所以单独一个函数。 */
export function parseJudgeResult(raw: unknown): JudgeResult | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>

  const intent = o.intent as Record<string, unknown> | undefined
  const signal = o.signal as Record<string, unknown> | undefined

  if (!intent || typeof intent.verdict !== 'string' || typeof intent.note !== 'string') return null
  if (!INTENT_VERDICTS.includes(intent.verdict as (typeof INTENT_VERDICTS)[number])) return null
  if (!signal || typeof signal.emotion !== 'string' || typeof signal.strength !== 'number') {
    return null
  }
  if (!Array.isArray(o.evidence) || o.evidence.length === 0) return null

  const evidence: EvidenceItem[] = []
  for (const e of o.evidence) {
    if (!e || typeof e !== 'object') return null
    const ei = e as Record<string, unknown>
    if (typeof ei.quote !== 'string' || typeof ei.why !== 'string') return null
    evidence.push({ quote: ei.quote, why: ei.why })
  }

  // searchQuery 是锦上添花：缺失或超长都不该让整次判断作废，裁一下继续。
  const rawQuery = typeof o.searchQuery === 'string' ? o.searchQuery.trim() : ''
  const searchQuery = rawQuery.replace(/\s+/g, ' ').slice(0, 20)

  return {
    intent: { verdict: intent.verdict, note: intent.note },
    evidence,
    signal: {
      emotion: signal.emotion,
      strength: Math.min(1, Math.max(0, signal.strength)),
    },
    searchQuery,
  }
}

/** 通用的 DeepSeek 调用。判断段和降级写话都用它。 */
export async function callDeepSeek(
  apiKey: string,
  system: string,
  user: string,
  maxTokens = 900,
): Promise<string> {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.7,
      response_format: { type: 'json_object' },
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(30_000),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new AnalyzeError(`DeepSeek 返回 ${res.status}：${text.slice(0, 300)}`, 'upstream')
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: unknown } }[]
  }
  const content = data.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) {
    throw new AnalyzeError('DeepSeek 返回内容为空', 'upstream')
  }
  return content
}

/** 只出「TA 这话是什么意思」这一半：intent / evidence / signal。 */
export async function judge(
  apiKey: string | undefined,
  req: AnalyzeRequest,
): Promise<JudgeResult> {
  if (!apiKey) throw new AnalyzeError('没有配置 DEEPSEEK_API_KEY', 'config')

  const system = buildJudgeSystemPrompt(req)
  const user = buildChatPrompt(req.chat)

  let lastError: unknown = null

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const raw = await callDeepSeek(apiKey, system, user, 900)
      const parsed = parseJudgeResult(safeJson(raw))
      if (parsed) return parsed
      lastError = new AnalyzeError('判断段输出不符合结构', 'parse')
    } catch (err) {
      if (err instanceof AnalyzeError) {
        if (err.kind === 'config') throw err
        if (err.kind === 'upstream' && /返回 4\d\d/.test(err.message)) throw err
        lastError = err
      } else {
        const detail = err instanceof Error ? err.message : String(err)
        lastError = new AnalyzeError(`连不上模型服务：${detail}`, 'upstream')
      }
    }
  }

  throw lastError instanceof Error ? lastError : new AnalyzeError('调用失败', 'upstream')
}
