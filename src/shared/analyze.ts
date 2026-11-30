/** 前后端共用的分析结果结构。G4 只做这五块，timeline / archive 留给后面。 */

export interface EvidenceItem {
  quote: string
  why: string
}

export interface ReplyOption {
  tone: string
  content: string
  cost: string
}

export interface AnalyzeResult {
  intent: { verdict: string; note: string }
  evidence: EvidenceItem[]
  signal: { emotion: string; strength: number }
  replies: ReplyOption[]
  trap: { content: string; why: string }
  /** 判断段顺手生成的知乎检索问题；可能缺省或为空串。 */
  searchQuery?: string
}

export interface ProfilePayload {
  gender: string
  mbti: string
  personality: string
  habits: string[]
  minefields: string[]
}

export interface ContactPayload {
  nickname: string
  relation: string
  relationIsCustom: boolean
  goal: string
  goalIsCustom: boolean
}

export interface AnalyzeRequest {
  chat: string
  contact: ContactPayload
  profile: ProfilePayload
}

export const INTENT_VERDICTS = ['试探', '拒绝', '求安慰', '施压', '延后', '寒暄'] as const

export const REPLY_TONES = ['稳妥', '主动', '降温'] as const

/** 一条知乎出处：标题 + 链接 + 摘要 + 赞同数。 */
export interface ZhihuHit {
  title: string
  url: string
  excerpt: string
  votes: number
  author: string
}

export interface SearchResponse {
  hits: ZhihuHit[]
  /** 没搜到时的原因，直接给用户看。 */
  note?: string
}

/** 校验模型返回的结构；不合格就返回 null，让上层决定重试还是降级。 */
export function parseAnalyzeResult(raw: unknown): AnalyzeResult | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>

  const intent = o.intent as Record<string, unknown> | undefined
  const signal = o.signal as Record<string, unknown> | undefined
  const trap = o.trap as Record<string, unknown> | undefined

  if (!intent || typeof intent.verdict !== 'string' || typeof intent.note !== 'string') {
    return null
  }
  if (!INTENT_VERDICTS.includes(intent.verdict as (typeof INTENT_VERDICTS)[number])) {
    return null
  }
  if (!signal || typeof signal.emotion !== 'string' || typeof signal.strength !== 'number') {
    return null
  }
  if (!trap || typeof trap.content !== 'string' || typeof trap.why !== 'string') {
    return null
  }
  if (!Array.isArray(o.evidence) || o.evidence.length === 0) return null
  if (!Array.isArray(o.replies) || o.replies.length < 3) return null

  const evidence: EvidenceItem[] = []
  for (const e of o.evidence) {
    const ei = e as Record<string, unknown>
    if (typeof ei.quote !== 'string' || typeof ei.why !== 'string') return null
    evidence.push({ quote: ei.quote, why: ei.why })
  }

  const replies: ReplyOption[] = []
  for (const r of o.replies) {
    const ri = r as Record<string, unknown>
    if (
      typeof ri.tone !== 'string' ||
      typeof ri.content !== 'string' ||
      typeof ri.cost !== 'string'
    ) {
      return null
    }
    // 模型换档名会让配色和顺序全乱，只认这三档。
    if (!REPLY_TONES.includes(ri.tone as (typeof REPLY_TONES)[number])) {
      return null
    }
    replies.push({ tone: ri.tone, content: ri.content, cost: ri.cost })
  }

  return {
    intent: { verdict: intent.verdict, note: intent.note },
    evidence,
    signal: {
      emotion: signal.emotion,
      strength: Math.min(1, Math.max(0, signal.strength)),
    },
    replies,
    trap: { content: trap.content, why: trap.why },
  }
}
