import { useEffect, useMemo, useState } from 'react'
import { db, type AnalysisRecord } from '../db'
import { GOAL_OPTIONS } from '../types'

interface Props {
  /** 空态那个按钮：回到聊天模式。 */
  onGoChat: () => void
}

/** 本地时间当周周一 00:00 的时间戳。周日 getDay()=0，要当成这一周的第 6 天。 */
function mondayStart(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  const offset = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - offset)
  return d.getTime()
}

function dayLabel(ts: number): string {
  const d = new Date(ts)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

/** 本周一 → 本周日，形如 11.30 – 12.6（月.日，不补零）。 */
function weekRangeLabel(): string {
  const start = mondayStart(Date.now())
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  const fmt = (d: Date) => `${d.getMonth() + 1}.${d.getDate()}`
  return `${fmt(new Date(start))} – ${fmt(end)}`
}

/** 众数。并列时取先出现的那个；一个都没有就返回 null。 */
function mode(values: string[]): string | null {
  const counts = new Map<string, number>()
  let best: string | null = null
  let bestCount = 0
  for (const v of values) {
    const n = (counts.get(v) ?? 0) + 1
    counts.set(v, n)
    if (n > bestCount) {
      best = v
      bestCount = n
    }
  }
  return best
}

interface ContactStat {
  contactId: number
  nickname: string
  count: number
  last: number
}

interface Bar {
  goal: string
  count: number
  pct: number
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="sketch-box px-3 py-3">
      <p className="text-[11px]" style={{ color: 'var(--sub)' }}>
        {label}
      </p>
      <p className="mt-1 text-sm leading-snug" style={{ color: 'var(--ink)' }}>
        {value}
      </p>
    </div>
  )
}

/**
 * 周总结：只读 db.analyses，不新开表、不调模型。
 * 昵称一律取记录里的快照 —— 关系可能已经被删了，不能回头查 contacts。
 */
export default function WeeklySummary({ onGoChat }: Props) {
  const [records, setRecords] = useState<AnalysisRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    db.analyses
      .toArray()
      .then((rows) => {
        setRecords(rows)
        setError(null)
      })
      .catch(() => {
        setError('读不到本机的分析记录。请确认没有用无痕窗口，且浏览器允许本站存储。')
      })
      .finally(() => setLoading(false))
  }, [])

  const stats = useMemo(() => {
    const thisMonday = mondayStart(Date.now())
    const lastMonday = mondayStart(thisMonday - 1)

    const thisWeek = records.filter((r) => r.createdAt >= thisMonday)
    const lastWeekCount = records.filter(
      (r) => r.createdAt >= lastMonday && r.createdAt < thisMonday,
    ).length

    // 按关系分组：次数 + 最近一次时间 + 最近一次记录里的昵称快照
    const groups = new Map<number, ContactStat>()
    for (const r of thisWeek) {
      const g = groups.get(r.contactId)
      if (!g) {
        groups.set(r.contactId, {
          contactId: r.contactId,
          nickname: r.nickname,
          count: 1,
          last: r.createdAt,
        })
      } else {
        g.count += 1
        if (r.createdAt >= g.last) {
          g.last = r.createdAt
          g.nickname = r.nickname
        }
      }
    }

    const top3 = [...groups.values()]
      .sort((a, b) => b.count - a.count || b.last - a.last)
      .slice(0, 3)

    const total = thisWeek.length
    const bars: Bar[] = GOAL_OPTIONS.map((o) => {
      const count = thisWeek.filter((r) => r.goal === o.value).length
      return {
        goal: o.value,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      }
    }).filter((b) => b.count > 0)

    return {
      m: total,
      n: groups.size,
      lastWeekCount,
      topEmotion: mode(thisWeek.map((r) => r.result.signal.emotion)),
      bars,
      top3,
    }
  }, [records])

  return (
    <section className="w-full">
      <h1 className="text-xl sm:text-2xl" style={{ color: 'var(--ink)' }}>
        周总结
      </h1>
      <p className="mt-1 text-xs" style={{ color: 'var(--sub)' }}>
        {weekRangeLabel()}
      </p>

      {loading && (
        <p className="mt-4 text-sm" style={{ color: 'var(--sub)' }}>
          正在数本机的记录…
        </p>
      )}

      {!loading && error && (
        <div className="sketch-box mt-4 px-4 py-3 text-xs leading-relaxed" style={{ color: 'var(--accent)' }}>
          {error}
        </div>
      )}

      {!loading && !error && stats.m === 0 && (
        <div className="sketch-box mt-4 px-6 py-14 text-center">
          <p className="text-base" style={{ color: 'var(--ink)' }}>
            这周还没分析过，去看一条
          </p>
          <button
            type="button"
            onClick={onGoChat}
            className="sketch-btn sketch-btn-primary mt-6 px-6 py-3 text-sm"
          >
            去聊天模式
          </button>
        </div>
      )}

      {!loading && !error && stats.m > 0 && (
        <div className="mt-4 space-y-4">
          <p className="text-base leading-relaxed sm:text-lg" style={{ color: 'var(--ink)' }}>
            这周你在 {stats.n} 段关系上，问了 {stats.m} 次「该怎么回」
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
            <Stat label="分析次数" value={String(stats.m)} />
            <Stat label="涉及关系" value={`${stats.n} 段`} />
            <Stat label="最常出现的情绪" value={stats.topEmotion ?? '—'} />
          </div>

          {stats.bars.length > 0 && (
            <div className="sketch-box px-5 py-5">
              <h2 className="text-sm" style={{ color: 'var(--ink)' }}>
                目的分布
              </h2>
              <ul className="mt-4 space-y-2.5">
                {stats.bars.map((b) => (
                  <li key={b.goal} className="flex items-center gap-3">
                    <span className="w-10 shrink-0 text-xs" style={{ color: 'var(--sub)' }}>
                      {b.goal}
                    </span>
                    <span
                      className="h-3 flex-1 overflow-hidden rounded-full"
                      style={{ background: '#f1f0ea' }}
                    >
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${b.pct}%`, background: 'var(--accent)' }}
                      />
                    </span>
                    <span
                      className="w-7 shrink-0 text-right text-xs"
                      style={{ color: 'var(--sub)' }}
                    >
                      {b.count}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="sketch-box px-5 py-5">
            <h2 className="text-sm" style={{ color: 'var(--ink)' }}>
              最关心的关系
            </h2>
            <ul className="mt-3 space-y-2">
              {stats.top3.map((g, i) => (
                <li key={g.contactId} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-sm" style={{ color: 'var(--ink)' }}>
                    {i + 1}. {g.nickname}
                  </span>
                  <span className="shrink-0 text-xs" style={{ color: 'var(--sub)' }}>
                    {g.count} 次 · {dayLabel(g.last)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs" style={{ color: 'var(--sub)' }}>
            {stats.lastWeekCount === 0
              ? '上周没有记录'
              : `上周 ${stats.lastWeekCount} 次 → 本周 ${stats.m} 次`}
          </p>
        </div>
      )}
    </section>
  )
}
