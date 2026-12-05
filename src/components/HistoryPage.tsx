import { useEffect, useMemo, useRef, useState } from 'react'
import { db, type AnalysisRecord } from '../db'
import { GOAL_OPTIONS, type ChatMessage } from '../types'
import ReplyCard from './ReplyCard'

interface Props {
  /** 从详情页进来时带上，自动筛到这段关系。 */
  filterContactId?: number
  /** 展开里那个「去这张卡」：跳到这段关系的详情。 */
  onOpenContact: (id: number) => void
}

type Range = 'week' | 'month' | 'all'

const RANGE_BUTTONS: { key: Range; label: string }[] = [
  { key: 'week', label: '本周' },
  { key: 'month', label: '本月' },
  { key: 'all', label: '全部' },
]

/** 本地周一 00:00。 */
function weekStart(): number {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

/** 本地本月 1 日 00:00。 */
function monthStart(): number {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(1)
  return d.getTime()
}

function dayLabel(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  const yesterday = new Date(now.getTime() - 24 * 3600 * 1000)
  if (sameDay(d, now)) return '今天'
  if (sameDay(d, yesterday)) return '昨天'
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function clock(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function lastThemLine(messages: ChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].who === 'them') return messages[i].text
  }
  return messages[messages.length - 1]?.text ?? ''
}

/** 一条横向的聊天气泡，跟 HistoryFeed 里的画法一致：我发在右，TA 发在左。 */
function Bubble({ msg, avatar }: { msg: ChatMessage; avatar: string }) {
  const mine = msg.who === 'me'
  return (
    <div className={`flex items-end gap-1.5 ${mine ? 'flex-row-reverse' : ''}`}>
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px]"
        style={{
          background: mine ? '#f2f1ec' : '#fff',
          color: 'var(--sub)',
          border: 'var(--stroke) solid var(--ink)',
        }}
      >
        {avatar}
      </span>
      <p
        className="sketch-box max-w-[78%] whitespace-pre-wrap break-words px-3 py-2 text-xs leading-relaxed"
        style={{
          background: mine ? '#f2f1ec' : '#fff',
          color: 'var(--ink)',
          borderRadius: '14px',
        }}
      >
        {msg.text}
      </p>
    </div>
  )
}

/**
 * 历史记录页：只读 db.analyses，不写不改。
 * 关系、时间、目的三组筛选 + 按天分组的时间流；展开看当时的聊天与结论。
 */
export default function HistoryPage({ filterContactId, onOpenContact }: Props) {
  const [records, setRecords] = useState<AnalysisRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [contactId, setContactId] = useState<number | null>(filterContactId ?? null)
  const [nickname, setNickname] = useState<string | null>(null)
  const [range, setRange] = useState<Range>('all')
  const [goal, setGoal] = useState<string | null>(null)

  const [openId, setOpenId] = useState<number | null>(null)
  // 两步确认：第一次点变成「确认删除？」，3 秒内再点才真删
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const confirmTimer = useRef<number | null>(null)

  function clearConfirmTimer() {
    if (confirmTimer.current !== null) {
      window.clearTimeout(confirmTimer.current)
      confirmTimer.current = null
    }
  }

  // 批量管理：选择模式 + 勾选集合 + 「删除所选」的两步确认
  const [manage, setManage] = useState(false)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [bulkConfirm, setBulkConfirm] = useState(false)
  const bulkTimer = useRef<number | null>(null)

  function clearBulkTimer() {
    if (bulkTimer.current !== null) {
      window.clearTimeout(bulkTimer.current)
      bulkTimer.current = null
    }
  }

  // 组件卸载时别把定时器留着
  useEffect(() => {
    return () => {
      clearConfirmTimer()
      clearBulkTimer()
    }
  }, [])

  function toggleSelect(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    setBulkConfirm(false)
    clearBulkTimer()
  }

  function exitManage() {
    setManage(false)
    setSelected(new Set())
    setBulkConfirm(false)
    clearBulkTimer()
  }

  function requestBulkDelete() {
    if (selected.size === 0) return
    if (bulkConfirm) {
      void doBulkDelete()
      return
    }
    setBulkConfirm(true)
    clearBulkTimer()
    bulkTimer.current = window.setTimeout(() => {
      setBulkConfirm(false)
      bulkTimer.current = null
    }, 3000)
  }

  async function doBulkDelete() {
    clearBulkTimer()
    setBulkConfirm(false)
    const ids = [...selected]
    try {
      await db.analyses.bulkDelete(ids)
      setRecords(await db.analyses.toArray())
      if (openId !== null && ids.includes(openId)) setOpenId(null)
      exitManage()
      setError(null)
    } catch {
      setError('批量删除失败，记录还在。请检查浏览器存储权限后重试。')
    }
  }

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

  // 从另一段关系的详情页再进来时，换成那一段
  useEffect(() => {
    setContactId(filterContactId ?? null)
  }, [filterContactId])

  const nicknames = useMemo(() => {
    const seen = new Set<string>()
    for (const r of records) if (r.nickname) seen.add(r.nickname)
    return [...seen].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
  }, [records])

  const filtered = useMemo(() => {
    const from = range === 'week' ? weekStart() : range === 'month' ? monthStart() : 0
    return records
      .filter((r) => contactId === null || r.contactId === contactId)
      .filter((r) => nickname === null || r.nickname === nickname)
      .filter((r) => goal === null || r.goal === goal)
      .filter((r) => r.createdAt >= from)
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [records, contactId, nickname, goal, range])

  const groups = useMemo(() => {
    const out: { label: string; items: AnalysisRecord[] }[] = []
    for (const r of filtered) {
      const label = dayLabel(r.createdAt)
      const last = out[out.length - 1]
      if (last && last.label === label) last.items.push(r)
      else out.push({ label, items: [r] })
    }
    return out
  }, [filtered])

  // 当前筛选下所有可勾选的记录 id（没 id 的老数据跳过）
  const selectableIds = useMemo(
    () => filtered.map((r) => r.id).filter((v): v is number => v != null),
    [filtered],
  )
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selected.has(id))

  // 从详情页带过来的 contactId 也要在下拉里显示出对应的名字
  const selectedName =
    nickname ??
    (contactId !== null
      ? records.find((r) => r.contactId === contactId)?.nickname ?? null
      : null)
  const hasFilter = contactId !== null || nickname !== null

  function clearFilters() {
    setContactId(null)
    setNickname(null)
  }

  /** 两步确认：第一次点只把按钮改成「确认删除？」，3 秒内再点才真删。 */
  function requestDelete(id: number) {
    if (confirmId === id) {
      void doDelete(id)
      return
    }
    setConfirmId(id)
    clearConfirmTimer()
    confirmTimer.current = window.setTimeout(() => {
      setConfirmId(null)
      confirmTimer.current = null
    }, 3000)
  }

  async function doDelete(id: number) {
    clearConfirmTimer()
    setConfirmId(null)
    try {
      await db.analyses.delete(id)
      // 重新从库里读一次，不整页刷新
      setRecords(await db.analyses.toArray())
      // 删的正好是展开的那条，就把它收起来
      if (openId === id) setOpenId(null)
      setError(null)
    } catch {
      setError('删除失败，这条记录还在。请检查浏览器存储权限后重试。')
    }
  }

  return (
    <section className="w-full">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-xl sm:text-2xl" style={{ color: 'var(--ink)' }}>
          历史记录
        </h1>
        {hasFilter && (
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'var(--accent)' }}>
              只看 {selectedName ?? '这段关系'}
            </span>
            <button type="button" onClick={clearFilters} className="sketch-btn px-3 py-1.5 text-xs">
              看全部
            </button>
          </div>
        )}
      </div>

      {/* 三组筛选：关系 / 时间 / 目的 */}
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-[11px]" style={{ color: 'var(--sub)' }}>
            关系
          </span>
          <select
            value={selectedName ?? ''}
            onChange={(e) => {
              const v = e.target.value
              setContactId(null)
              setNickname(v === '' ? null : v)
            }}
            className="sketch-input px-3 py-2 text-sm"
          >
            <option value="">全部</option>
            {nicknames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-col gap-1">
          <span className="text-[11px]" style={{ color: 'var(--sub)' }}>
            时间
          </span>
          <div className="flex gap-1.5">
            {RANGE_BUTTONS.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRange(r.key)}
                className={`sketch-pill px-3 py-1.5 text-xs ${range === r.key ? 'is-on' : ''}`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[11px]" style={{ color: 'var(--sub)' }}>
            目的
          </span>
          <select
            value={goal ?? ''}
            onChange={(e) => setGoal(e.target.value === '' ? null : e.target.value)}
            className="sketch-input px-3 py-2 text-sm"
          >
            <option value="">全部</option>
            {GOAL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.value}
              </option>
            ))}
          </select>
        </label>

        {/* 批量管理：进/出选择模式 */}
        <button
          type="button"
          onClick={() => {
            if (manage) {
              exitManage()
            } else {
              setOpenId(null)
              setManage(true)
            }
          }}
          className={`ml-auto ${manage ? 'sketch-btn sketch-btn-primary' : 'sketch-btn'} px-3 py-2 text-xs`}
        >
          {manage ? '退出管理' : '批量管理'}
        </button>
      </div>

      {/* 选择模式下的操作栏 */}
      {manage && (
        <div
          className="mt-3 flex flex-wrap items-center gap-3 text-xs"
          style={{ color: 'var(--sub)' }}
        >
          <span>已选 {selected.size} 条</span>
          <button
            type="button"
            onClick={() => {
              setSelected(allSelected ? new Set() : new Set(selectableIds))
              setBulkConfirm(false)
              clearBulkTimer()
            }}
            className="sketch-btn px-3 py-1.5 text-xs"
          >
            {allSelected ? '全不选' : '全选'}
          </button>
          <button
            type="button"
            onClick={requestBulkDelete}
            disabled={selected.size === 0}
            className="sketch-btn sketch-btn-primary ml-auto px-3 py-1.5 text-xs disabled:opacity-40"
          >
            {bulkConfirm ? `确认删除 ${selected.size} 条？` : '删除所选'}
          </button>
        </div>
      )}

      {loading && (
        <p className="mt-5 text-sm" style={{ color: 'var(--sub)' }}>
          正在读本机记录…
        </p>
      )}

      {!loading && error && (
        <div
          className="sketch-box mt-4 px-4 py-3 text-xs leading-relaxed"
          style={{ color: 'var(--accent)' }}
        >
          {error}
        </div>
      )}

      {!loading && !error && records.length === 0 && (
        <p className="mt-6 text-sm" style={{ color: 'var(--sub)' }}>
          还没有记录，分析过的每一次都会排在这里
        </p>
      )}

      {!loading && !error && records.length > 0 && filtered.length === 0 && (
        <p className="mt-6 text-sm" style={{ color: 'var(--sub)' }}>
          这个筛选下没有记录，换个条件试试
        </p>
      )}

      {!loading && !error && groups.length > 0 && (
        <div className="mt-4 space-y-4">
          {groups.map((g) => (
            <div key={g.label} className="space-y-2">
              <p className="text-center text-[11px]" style={{ color: 'var(--sub)' }}>
                {g.label}
              </p>

              {g.items.map((r) => {
                const open = openId === r.id
                const preview = lastThemLine(r.messages)
                return (
                  <div key={r.id ?? r.createdAt} className="sketch-box">
                    <button
                      type="button"
                      onClick={() => {
                        if (manage) {
                          if (r.id != null) toggleSelect(r.id)
                          return
                        }
                        // 收起时顺手把「确认删除？」的待确认状态清掉
                        setConfirmId(null)
                        clearConfirmTimer()
                        setOpenId(open ? null : r.id ?? null)
                      }}
                      className="flex w-full items-start gap-2 px-3 py-2 text-left"
                    >
                      {manage && (
                        <span
                          aria-hidden
                          className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px]"
                          style={{
                            border: 'var(--stroke) solid var(--ink)',
                            background:
                              r.id != null && selected.has(r.id) ? 'var(--ink)' : 'transparent',
                          }}
                        >
                          {r.id != null && selected.has(r.id) && (
                            <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden>
                              <path
                                d="M2 6.2 4.8 9 10 3.4"
                                fill="none"
                                stroke="var(--card)"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 truncate text-xs" style={{ color: 'var(--accent)' }}>
                            {r.goal}
                            <span className="ml-2" style={{ color: 'var(--sub)' }}>
                              {r.nickname}
                            </span>
                          </span>
                          <span className="shrink-0 text-[11px]" style={{ color: 'var(--sub)' }}>
                            {clock(r.createdAt)} {manage ? '' : open ? '收起' : '展开'}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs" style={{ color: 'var(--ink)' }}>
                          「{preview}」
                        </p>
                      </div>
                    </button>

                    {open && !manage && (
                      <div className="mt-2 space-y-2 px-2 pb-2">
                        <div
                          className="space-y-1.5 rounded-xl px-2 py-2"
                          style={{ background: '#f8f7f2' }}
                        >
                          <p className="text-center text-[11px]" style={{ color: 'var(--sub)' }}>
                            这次分析的聊天 · 目的「{r.goal}」
                          </p>
                          {r.messages.map((m) => (
                            <Bubble
                              key={m.id}
                              msg={m}
                              avatar={m.who === 'me' ? '我' : r.nickname.slice(0, 1)}
                            />
                          ))}
                        </div>

                        <div
                          className="rounded-xl border-[1.4px] px-3 py-2"
                          style={{ borderColor: 'var(--ink)' }}
                        >
                          <p className="text-xs" style={{ color: 'var(--sub)' }}>
                            {r.result.intent.verdict} · {r.result.signal.emotion}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ink)' }}>
                            {r.result.intent.note}
                          </p>
                        </div>

                        <div className="space-y-2">
                          {r.result.replies.map((rep, i) => (
                            <ReplyCard key={`${r.id}-${rep.tone}-${i}`} option={rep} index={i} />
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenContact(r.contactId)}
                          className="sketch-btn w-full py-2 text-[11px]"
                        >
                          去这张卡
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (r.id != null) requestDelete(r.id)
                          }}
                          className="w-full py-2 text-[11px]"
                          style={{
                            color: confirmId === r.id ? 'var(--accent)' : 'var(--sub)',
                          }}
                        >
                          {confirmId === r.id ? '确认删除？' : '删掉这条记录'}
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
