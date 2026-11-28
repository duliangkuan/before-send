import type { SearchResponse } from '../shared/analyze'

/** 拿不到出处时也要给一句人话，所以这里不抛错，一律返回 {hits, note}。 */
export async function searchEvidence(query: string): Promise<SearchResponse> {
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&count=3`)
    if (!res.ok) {
      return { hits: [], note: '拿不到出处，稍后再试。' }
    }
    return (await res.json()) as SearchResponse
  } catch {
    return { hits: [], note: '连不上本地服务。' }
  }
}
