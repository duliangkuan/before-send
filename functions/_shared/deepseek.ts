import { parseAnalyzeResult, type AnalyzeRequest, type AnalyzeResult } from './types'
import { buildSystemPrompt, buildUserPrompt } from './prompt'

const ENDPOINT = 'https://api.deepseek.com/chat/completions'

export type FailKind = 'config' | 'upstream' | 'parse'

export class AnalyzeError extends Error {
  readonly kind: FailKind
  constructor(message: string, kind: FailKind) {
    super(message)
    this.kind = kind
  }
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

async function callOnce(apiKey: string, system: string, user: string): Promise<string> {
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
      max_tokens: 1200,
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

export async function analyze(
  apiKey: string | undefined,
  req: AnalyzeRequest,
): Promise<AnalyzeResult> {
  if (!apiKey) {
    throw new AnalyzeError('没有配置 DEEPSEEK_API_KEY', 'config')
  }

  const system = buildSystemPrompt(req)
  const user = buildUserPrompt(req.chat)

  let lastError: unknown = null

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const raw = await callOnce(apiKey, system, user)
      const parsed = parseAnalyzeResult(safeJson(raw))
      if (parsed) return parsed
      lastError = new AnalyzeError('模型输出不符合结构', 'parse')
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

  throw lastError instanceof Error
    ? lastError
    : new AnalyzeError('调用失败', 'upstream')
}
