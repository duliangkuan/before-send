import { runAnalyze } from '../functions/_shared/analyze-core'
import { AnalyzeError } from '../functions/_shared/deepseek'
import type { AnalyzeRequest } from '../functions/_shared/types'

export const config = { runtime: 'edge' }

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return json({ error: '只接受 POST。' }, 405)
  }

  let body: Partial<AnalyzeRequest>
  try {
    body = (await req.json()) as Partial<AnalyzeRequest>
  } catch {
    return json({ error: '请求格式不对。' }, 400)
  }

  const chat = typeof body.chat === 'string' ? body.chat.trim() : ''

  if (chat.length < 4) {
    return json({ error: '聊天记录太短了，至少贴两句话。' }, 400)
  }
  if (chat.length > 4000) {
    return json({ error: '太长了一次看不完，贴最近二十来条就够。' }, 400)
  }
  if (!body.contact || !body.profile) {
    return json({ error: '请求里缺关系卡或画像。' }, 400)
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
    return json(result)
  } catch (err) {
    if (err instanceof AnalyzeError) {
      let message = '模型那边出问题了，稍后再试。'
      if (err.kind === 'config') {
        message = '服务器没配上 DeepSeek 的 Key。'
      } else if (err.kind === 'parse') {
        message = '模型这次没按格式回答，再点一次通常就好了。'
      } else if (/401|403/.test(err.message)) {
        message = 'DeepSeek 说这个 Key 不对。'
      } else if (/402|余额|insufficient/i.test(err.message)) {
        message = 'DeepSeek 账户余额不足。'
      } else if (/429|rate/i.test(err.message)) {
        message = '调用太频繁了，等几秒再试。'
      } else if (/连不上模型服务|fetch failed|timeout|aborted/i.test(err.message)) {
        message = '连不上模型服务，检查一下网络，再试一次。'
      }
      return json({ error: message, detail: err.message }, 502)
    }
    return json({ error: '服务器内部错误。' }, 500)
  }
}
