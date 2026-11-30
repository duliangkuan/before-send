import type { SearchResponse } from '../shared/analyze'

/**
 * 拿不到出处时也要给一句人话，所以这里不抛错，一律返回 {hits, note}。
 * relation 要传：知乎的语料里情绪类问题绝大多数是恋爱向的，
 * 只靠检索词会被拖过去，服务端还要按关系再筛一遍。
 */
export async function searchEvidence(
  query: string,
  relation: string,
  goal: string,
): Promise<SearchResponse> {
  try {
    const params = new URLSearchParams({ q: query, count: '3' })
    if (relation) params.set('relation', relation)
    if (goal) params.set('goal', goal)
    const res = await fetch(`/api/search?${params.toString()}`)
    if (!res.ok) {
      return { hits: [], note: '拿不到出处，稍后再试。' }
    }
    return (await res.json()) as SearchResponse
  } catch {
    return { hits: [], note: '连不上本地服务。' }
  }
}
