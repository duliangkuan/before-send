import { useState } from 'react'
import { searchEvidence } from '../api/search'
import type { ZhihuHit } from '../shared/analyze'

interface Props {
  query: string
  /** 我和对方是什么关系，服务端拿它筛掉别的关系的讨论。 */
  relation: string
  /** 这段关系我想怎么样，服务端拿它给结果排序（不筛选）。 */
  goal: string
}

export default function EvidenceLinks({ query, relation, goal }: Props) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [hits, setHits] = useState<ZhihuHit[]>([])
  const [note, setNote] = useState<string | null>(null)

  async function load() {
    setOpen(true)
    // 请求还没回来时别重复打——知乎对频率敏感。
    if (loading) return
    // 只有已经拿到结果才跳过。
    if (hits.length > 0) return
    setLoading(true)
    setNote(null)
    const res = await searchEvidence(query, relation, goal)
    setHits(res.hits)
    setNote(res.note ?? null)
    setLoading(false)
  }

  return (
    <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--line)' }}>
      <button
        type="button"
        onClick={load}
        className="-my-1 rounded-lg py-2 pr-2 text-xs"
        style={{ color: 'var(--sage)' }}
      >
        {open ? '别人怎么解的 ▾' : '看看别人怎么解的 ›'}
      </button>

      {open && (
        <div className="mt-2 space-y-2">
          {loading && (
            <p className="text-xs" style={{ color: 'var(--sub)' }}>
              正在知乎上找…
            </p>
          )}

          {note && !loading && (
            <p className="text-xs" style={{ color: 'var(--warm)' }}>
              {note}
            </p>
          )}

          {hits.map((h) => (
            <a
              key={h.url}
              href={h.url}
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg border px-3 py-2"
              style={{ borderColor: 'var(--line)', background: '#fff' }}
            >
              <span className="block text-xs font-medium" style={{ color: 'var(--ink)' }}>
                {h.title}
              </span>
              <span className="mt-0.5 block text-xs" style={{ color: 'var(--sub)' }}>
                {h.votes > 0 ? `${h.votes} 赞同` : '赞同数未知'}
                {h.author ? ` · ${h.author}` : ''}
              </span>
              {h.excerpt && (
                <span className="mt-1 block text-xs leading-relaxed" style={{ color: 'var(--sub)' }}>
                  {h.excerpt}…
                </span>
              )}
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
