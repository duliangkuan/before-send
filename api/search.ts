import { ZhihuError, searchZhihu } from '../functions/_shared/zhihu'
import { filterHitsByRelation } from '../functions/_shared/relation-filter'

export const config = { runtime: 'edge' }

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const q = (url.searchParams.get('q') ?? '').trim()
  const relation = (url.searchParams.get('relation') ?? '').trim()
  const goal = (url.searchParams.get('goal') ?? '').trim()
  const rawCount = Number(url.searchParams.get('count') ?? '3')
  const count = Number.isFinite(rawCount) ? rawCount : 3

  if (!q) {
    return json({ hits: [], note: '没有搜索词。' }, 400)
  }

  try {
    const found = await searchZhihu(process.env.ZHIHU_ACCESS_SECRET, q, count)
    if (found.length === 0) {
      return json({ hits: [], note: '没搜到相关的知乎内容，换个说法再试。' })
    }

    // 检索词里带了关系也可能被拖到恋爱贴上，所以在结果侧按关系再筛一遍。
    const { hits, dropped } = filterHitsByRelation(found, relation, goal)
    if (hits.length === 0) {
      return json({
        hits: [],
        note: dropped > 0 ? `知乎上这几条都是别的关系的讨论，跟「${relation}」不合适，先不给你了。` : '没搜到相关的知乎内容。',
      })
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
