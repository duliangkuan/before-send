import { AnalyzeError, callDeepSeek, judge } from './deepseek'
import { parseSpeakResult, speak, type SpeakResult } from './doubao'
import { buildChatPrompt, buildSpeakSystemPrompt } from './prompt'
import type { AnalyzeRequest, AnalyzeResult } from './types'

export interface AnalyzeEnv {
  DEEPSEEK_API_KEY?: string
  ARK_API_KEY?: string
  ARK_MODEL?: string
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
 * 豆包挂了就用 DeepSeek 顶上。
 * 写出来可能没豆包那么像人话，但比整个分析失败强。
 */
async function speakFallback(env: AnalyzeEnv, req: AnalyzeRequest): Promise<SpeakResult> {
  if (!env.DEEPSEEK_API_KEY) {
    throw new AnalyzeError('写回复的两条通道都不可用', 'config')
  }
  const raw = await callDeepSeek(
    env.DEEPSEEK_API_KEY,
    buildSpeakSystemPrompt(req),
    buildChatPrompt(req.chat),
    1200,
  )
  const parsed = parseSpeakResult(safeJson(raw))
  if (!parsed) throw new AnalyzeError('降级写话也没成功', 'parse')
  return parsed
}

/**
 * 一次分析 = 两段并行。
 *
 *   判断段（DeepSeek）：TA 这话什么意思、什么情绪、依据哪几句
 *   说话段（豆包）：  该怎么回、千万别怎么回
 *
 * 两段同时发起，谁先回来算谁的，总时间取较长的那一个。
 * 判断段失败即整体失败；说话段失败自动降级。
 */
export async function runAnalyze(
  env: AnalyzeEnv,
  req: AnalyzeRequest,
): Promise<AnalyzeResult> {
  const [judgeOutcome, speakOutcome] = await Promise.allSettled([
    judge(env.DEEPSEEK_API_KEY, req),
    speak(env.ARK_API_KEY, env.ARK_MODEL, req),
  ])

  // 判断段是核心，没有它整个结果不成立。
  if (judgeOutcome.status === 'rejected') {
    throw judgeOutcome.reason
  }
  const j = judgeOutcome.value

  let s: SpeakResult | null = speakOutcome.status === 'fulfilled' ? speakOutcome.value : null

  if (!s) {
    const reason =
      speakOutcome.status === 'rejected' && speakOutcome.reason instanceof Error
        ? speakOutcome.reason.message
        : '未知原因'
    console.log('[analyze] 豆包这一段失败，降级用 DeepSeek 写回复：', reason)
    try {
      s = await speakFallback(env, req)
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err)
      throw new AnalyzeError(`回复没写出来（${detail}），重试一次通常就好`, 'upstream')
    }
  }

  return {
    intent: j.intent,
    evidence: j.evidence,
    signal: j.signal,
    replies: s.replies,
    trap: s.trap,
    searchQuery: j.searchQuery,
  }
}
