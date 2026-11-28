import type { AnalyzeRequest, AnalyzeResult } from '../shared/analyze'

export class ApiError extends Error {}

export async function requestAnalyze(payload: AnalyzeRequest): Promise<AnalyzeResult> {
  let res: Response
  try {
    res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new ApiError('连不上本地服务。检查那个「别关我」的窗口还在不在。')
  }

  const data: unknown = await res.json().catch(() => null)

  if (!res.ok) {
    const obj = data as { error?: unknown } | null
    const msg =
      obj && typeof obj.error === 'string' ? obj.error : `请求失败（HTTP ${res.status}）`
    throw new ApiError(msg)
  }

  return data as AnalyzeResult
}
