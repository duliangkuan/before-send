import { VISION_SYSTEM, VISION_USER, parseVisionResult } from '../functions/_shared/vision'

export const config = { runtime: 'edge' }

const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions'

interface Body {
  image?: string
}

function bad(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return bad('只支持 POST', 405)

  const key = process.env.DEEPSEEK_API_KEY
  if (!key) return bad('服务器没有配置 DEEPSEEK_API_KEY', 500)

  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return bad('请求体不是合法 JSON')
  }

  const image = typeof body.image === 'string' ? body.image : ''
  if (!image.startsWith('data:image/')) {
    return bad('缺少图片数据（需要 data:image/... 开头的字符串）')
  }

  // base64 图会撑大请求体，粗略挡一下：7MB 的 base64 ≈ 5MB 图
  if (image.length > 7_000_000) {
    return bad('截图太大了，压缩一下再传')
  }

  try {
    const upstream = await fetch(DEEPSEEK_URL, {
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
      return bad(`读图服务返回 ${upstream.status}：${detail.slice(0, 300)}`, 502)
    }

    const data = (await upstream.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    const raw = data.choices?.[0]?.message?.content ?? ''
    const messages = parseVisionResult(raw)

    if (messages.length === 0) {
      return bad('图里的聊天没读出来。换一张更清晰的截图，或者直接粘贴文字。', 422)
    }

    return new Response(JSON.stringify({ messages }), {
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : '未知错误'
    return bad(`读图失败：${msg}`, 502)
  }
}
