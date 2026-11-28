import { ZhihuError, searchZhihu } from '../_shared/zhihu'

interface Env {
  DEEPSEEK_API_KEY?: string
  ZHIHU_ACCESS_SECRET?: string
}

interface Ctx {
  request: Request
  env: Env
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

export async function onRequestGet(ctx: Ctx): Promise<Response> {
  const url = new URL(ctx.request.url)
  const q = (url.searchParams.get('q') ?? '').trim()
  const rawCount = Number(url.searchParams.get('count') ?? '3')
  const count = Number.isFinite(rawCount) ? rawCount : 3

  if (!q) {
    return json({ hits: [], note: '没有搜索词。' }, 400)
  }

  try {
    const hits = await searchZhihu(ctx.env.ZHIHU_ACCESS_SECRET, q, count)
    if (hits.length === 0) {
      return json({ hits: [], note: '没搜到相关的知乎内容，换个说法再试。' })
    }
    return json({ hits })
  } catch (err) {
    if (err instanceof ZhihuError) {
      let note = '知乎那边暂时拿不到出处。'
      if (err.kind === 'config') {
        note = '没配上知乎的密钥。'
      } else if (/20001/.test(err.message)) {
        note = '知乎密钥没通过。'
      } else if (/30001|30002/.test(err.message)) {
        note = '知乎额度用完了，或者调用太频繁。'
      } else if (/30003/.test(err.message)) {
        note = '知乎风控拦了这次请求，等一会儿再试。'
      }
      return json({ hits: [], note })
    }
    return json({ hits: [], note: '服务器内部错误。' })
  }
}
