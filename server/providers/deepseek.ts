import {
  parseAnalyzeResult,
  type AnalyzeRequest,
  type AnalyzeResult,
} from '../../src/shared/analyze'
import { buildSystemPrompt, buildUserPrompt } from '../prompts/system'

const ENDPOINT = 'https://api.deepseek.com/chat/completions'

export type FailKind = 'config' | 'upstream' | 'parse'

export class AnalyzeError extends Error {
  readonly kind: FailKind
  constructor(message: string, kind: FailKind) {
    super(message)
    this.kind = kind
  }
}

/** 模型有时会把 JSON 包在 ```json 里，剥掉再解析。 */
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
    throw new AnalyzeError(
      `DeepSeek 返回 ${res.status}：${text.slice(0, 300)}`,
      'upstream',
    )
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

/**
 * 调一次模型拿六字段。结构不合格重试一次；两次都不行就抛错，
 * 让前端给一句人话，而不是让用户对着白屏猜。
 */
export async function analyze(req: AnalyzeRequest): Promise<AnalyzeResult> {
  const apiKey = process.env.DEEPSEEK_API_KEY
  if (!apiKey) {
    throw new AnalyzeError('没有读到 DEEPSEEK_API_KEY', 'config')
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
        // 配置错误重试没用，直接抛。
        if (err.kind === 'config') throw err
        // 4xx（Key 错 / 余额不足 / 限流）重试也没用，只会让用户白等一轮。
        if (err.kind === 'upstream' && /返回 4\d\d/.test(err.message)) throw err
        lastError = err
      } else {
        // fetch 抛的 TypeError / AbortError / DNS 失败等，必须包装成 upstream，
        // 否则上层只认得 AnalyzeError，会当成「服务器内部错误」——用户断网时
        // 看到的就是那句毫无用处的话。
        const detail = err instanceof Error ? err.message : String(err)
        lastError = new AnalyzeError(`连不上模型服务：${detail}`, 'upstream')
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new AnalyzeError('调用失败', 'upstream')
}
