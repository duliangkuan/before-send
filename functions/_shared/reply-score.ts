import type { ReplyOption } from './types'

/**
 * 给一组「三条回复 + trap」打分。
 *
 * 为什么需要它：同一段聊天、同一份提示词，豆包跑两遍出来的质量能差一个档
 * （实测案例4：一次是「好的，那我不打扰你啦」收尾，一次是「那就在学校说，有空吗？」接住）。
 * 与其继续堆规则去「教育」模型，不如一次生成两版，用能判定的硬指标挑更好的那版。
 *
 * 打分只扣分不加分，100 分起步。规则都是可判定的，不做审美判断。
 */

const DEAD_END_WORDS = ['算了', '不说这个了', '先这样吧', '回头再说', '我缓缓', '别说了', '先不聊', '下次再说']
const DEAD_END_OUTCOMES = ['结束', '停滞', '中断', '冷掉', '不会主动', '我先开口', '就不聊了']
const PUSH_HINTS = ['？', '?', '一起', '要不要', '陪', '说说', '跟我', '来']
const NEGATIVE_EMOJI = ['🙄', '😒', '😤', '😮‍💨', '🙃', '😑']
const APOLOGY_OPENERS = ['抱歉', '对不起', '不好意思', '是我']
const CLOSING_PHRASES = ['那好吧', '好吧', '好的', '好哒', '知道了', '行吧', '算了', '随便', '都行', '随你', '嗯嗯']
const TIME_TOKENS = /(?:周[一二三四五六日天]|星期[一二三四五六日天]|上午|下午|中午|晚上|早上|明天|后天|昨天|今天|这会儿|\d{1,2}\s*点|\d{1,2}\s*号)/g

function normalize(text: string): string {
  return text.replace(/[\s\p{P}\p{S}]/gu, '')
}

export interface ScoreInput {
  replies: ReplyOption[]
  trap?: { content: string; why: string }
  chat?: string
}

export interface ScoreResult {
  score: number
  issues: string[]
}

export function scoreReplies(input: ScoreInput): ScoreResult {
  let score = 100
  const issues: string[] = []
  const hit = (points: number, why: string) => {
    score -= points
    issues.push(why)
  }

  const byTone = new Map(input.replies.map((r) => [r.tone, r]))
  const steady = byTone.get('稳妥')
  const active = byTone.get('主动')

  if (steady) {
    const word = DEAD_END_WORDS.find((w) => steady.content.includes(w))
    if (word) hit(30, `稳妥含关话题词「${word}」`)

    const outcome = DEAD_END_OUTCOMES.find((w) => steady.cost.includes(w))
    if (outcome) hit(25, `稳妥的 cost 写成降温代价（${outcome}）`)

    // 只道歉 = 把错全揽了，一个字都没接住对方
    if (APOLOGY_OPENERS.some((w) => steady.content.trim().startsWith(w))) {
      hit(12, '稳妥只道歉，没接对方的内容')
    }
  }

  if (active && !PUSH_HINTS.some((h) => active.content.includes(h))) {
    hit(15, '主动没把话头递回去')
  }

  const seen = new Set<string>()
  for (const r of input.replies) {
    const key = normalize(r.content)
    if (key && seen.has(key)) {
      hit(30, '两条回复是同一句')
      break
    }
    seen.add(key)
  }

  for (const r of input.replies) {
    if (r.tone !== '稳妥' && r.tone !== '主动') continue
    const bad = NEGATIVE_EMOJI.find((e) => r.content.includes(e))
    if (bad) {
      hit(15, `${r.tone} 用了负面表情 ${bad}`)
      break
    }
  }

  if (input.trap && input.trap.content.trim()) {
    const trapKey = normalize(input.trap.content)
    let collided = false
    for (const r of input.replies) {
      const key = normalize(r.content)
      if (!key || !trapKey) continue
      if (key === trapKey || key.includes(trapKey) || trapKey.includes(key)) {
        hit(20, `trap 与${r.tone}撞车`)
        collided = true
        break
      }
    }
    if (!collided) {
      const trapStock = CLOSING_PHRASES.some((p) => input.trap!.content.includes(p))
      const twin = trapStock && input.replies.find((r) => CLOSING_PHRASES.some((p) => r.content.includes(p)))
      if (twin) hit(20, `trap 与${twin.tone}都是敷衍套话`)
    }
  }

  if (typeof input.chat === 'string' && input.chat) {
    const flatChat = input.chat.replace(/\s+/g, '')
    const invented = new Set<string>()
    for (const r of input.replies) {
      for (const m of r.content.matchAll(TIME_TOKENS)) {
        const token = m[0].replace(/\s+/g, '')
        if (!flatChat.includes(token)) invented.add(token)
      }
    }
    if (invented.size) hit(20, `编了原文没有的时间「${[...invented].join('、')}」`)
  }

  return { score: Math.max(0, score), issues }
}

/** 从若干候选里挑分最高的；同分取先来的（温度低的那个先跑）。 */
export function pickBest<T extends { replies: ReplyOption[]; trap: { content: string; why: string } }>(
  candidates: T[],
  chat: string,
): { best: T; score: number; issues: string[] } {
  let best = candidates[0]
  let bestScore = scoreReplies({ replies: best.replies, trap: best.trap, chat })
  for (const cand of candidates.slice(1)) {
    const s = scoreReplies({ replies: cand.replies, trap: cand.trap, chat })
    if (s.score > bestScore.score) {
      best = cand
      bestScore = s
    }
  }
  return { best, score: bestScore.score, issues: bestScore.issues }
}
