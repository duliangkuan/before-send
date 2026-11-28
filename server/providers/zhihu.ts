import type { ZhihuHit } from '../../src/shared/analyze'

const BASE = 'https://developer.zhihu.com'
const SEARCH_PATH = '/api/v1/content/zhihu_search'

export type ZhihuFailKind = 'config' | 'upstream' | 'empty'

export class ZhihuError extends Error {
  readonly kind: ZhihuFailKind
  constructor(message: string, kind: ZhihuFailKind) {
    super(message)
    this.kind = kind
  }
}

interface RawItem {
  Title?: unknown
  Url?: unknown
  ContentText?: unknown
  VoteUpCount?: unknown
  AuthorName?: unknown
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

/**
 * 调知乎站内搜索。
 * 官方限制：Query 必填、Count 最多 10、无分页、HasMore 恒为 false。
 * 时间戳必须秒级且与服务端相差 ≤10 分钟，所以每次现取。
 */
export async function searchZhihu(query: string, count = 3): Promise<ZhihuHit[]> {
  const secret = process.env.ZHIHU_ACCESS_SECRET
  if (!secret) {
    throw new ZhihuError('没有读到 ZHIHU_ACCESS_SECRET', 'config')
  }

  const q = query.trim().slice(0, 100)
  if (!q) throw new ZhihuError('搜索词为空', 'empty')

  const safeCount = Math.min(10, Math.max(1, count))
  const url = `${BASE}${SEARCH_PATH}?Query=${encodeURIComponent(q)}&Count=${safeCount}`
  const timestamp = Math.floor(Date.now() / 1000).toString()

  let res: Response
  try {
    res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secret}`,
        'X-Request-Timestamp': timestamp,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(15_000),
    })
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    throw new ZhihuError(`连不上知乎：${detail}`, 'upstream')
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new ZhihuError(`知乎返回 HTTP ${res.status}：${text.slice(0, 200)}`, 'upstream')
  }

  // 不要把 res.json() 直接放进 try 外面：WAF 或网关有时回 HTML，
  // 那会抛 SyntaxError 并被上层当成「服务器内部错误」，降级文案就没了。
  let data: { Code?: unknown; Message?: unknown; Data?: { Items?: unknown } }
  try {
    const text = await res.text()
    data = JSON.parse(text) as typeof data
  } catch {
    throw new ZhihuError('知乎返回的不是 JSON（可能被网关拦了）', 'upstream')
  }

  const code = typeof data.Code === 'number' ? data.Code : -1
  if (code !== 0) {
    const msg = typeof data.Message === 'string' ? data.Message : '未知错误'
    // 30001/30002 限流或额度、20001 鉴权失败
    const kind: ZhihuFailKind = code === 20001 ? 'config' : 'upstream'
    throw new ZhihuError(`知乎 Code ${code}：${msg}`, kind)
  }

  const items = Array.isArray(data.Data?.Items) ? (data.Data.Items as RawItem[]) : []
  const hits: ZhihuHit[] = []
  for (const it of items) {
    const title = str(it.Title)
    const link = str(it.Url)
    if (!title || !link) continue
    hits.push({
      title,
      url: link,
      excerpt: str(it.ContentText).replace(/\s+/g, ' ').slice(0, 80),
      votes: num(it.VoteUpCount),
      author: str(it.AuthorName),
    })
    if (hits.length >= safeCount) break
  }

  // 按赞同数降序，把最像"高赞回答"的放前面。
  hits.sort((a, b) => b.votes - a.votes)
  return hits
}
