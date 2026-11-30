import { useState } from 'react'
import type { AnalysisRecord } from '../db'
import type { ChatMessage } from '../types'
import ReplyCard from './ReplyCard'

interface Props {
  nickname: string
  records: AnalysisRecord[]
  onDelete: (id: number) => void
}

function dayLabel(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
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

/** 一条横向的聊天气泡。我发在右，TA 发在左 —— 跟微信一样。 */
function Bubble({ msg, avatar }: { msg: ChatMessage; avatar: string }) {
  const mine = msg.who === 'me'
  return (
    <div className={`flex items-end gap-1.5 ${mine ? 'flex-row-reverse' : ''}`}>
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[10px]"
        style={{
          background: mine ? 'var(--sage)' : '#fff',
          color: mine ? '#fffdf9' : 'var(--sub)',
          border: mine ? 'none' : '1px solid var(--line)',
        }}
      >
        {avatar}
      </span>
      <p
        className="max-w-[78%] whitespace-pre-wrap break-words px-3 py-2 text-xs leading-relaxed"
        style={
          mine
            ? { background: 'var(--sage)', color: '#fffdf9', borderRadius: '12px 12px 4px 12px' }
            : { background: '#fff', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: '12px 12px 12px 4px' }
        }
      >
        {msg.text}
      </p>
    </div>
  )
}

export default function HistoryFeed({ nickname, records, onDelete }: Props) {
  const [openId, setOpenId] = useState<number | null>(records[0]?.id ?? null)

  if (records.length === 0) {
    return (
      <p className="px-1 text-xs leading-relaxed" style={{ color: 'var(--sub)' }}>
        还没有记录。分析过的每一次都会按时间排在这里。
      </p>
    )
  }

  // 按天分组，天与天之间插一条灰色日期，跟微信一样。
  const groups: { label: string; items: AnalysisRecord[] }[] = []
  for (const r of records) {
    const label = dayLabel(r.createdAt)
    const last = groups[groups.length - 1]
    if (last && last.label === label) last.items.push(r)
    else groups.push({ label, items: [r] })
  }

  return (
    <div className="space-y-1">
      {groups.map((g) => (
        <div key={g.label} className="space-y-2">
          <p className="py-1 text-center text-[11px]" style={{ color: 'var(--sub)', opacity: 0.8 }}>
            {g.label}
          </p>

          {g.items.map((r) => {
            const open = openId === r.id
            const preview = lastThemLine(r.messages)
            return (
              <div key={r.id} className="rounded-2xl" style={{ background: open ? 'var(--card)' : 'transparent' }}>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : (r.id ?? null))}
                  className="w-full rounded-2xl px-2 py-2 text-left"
                  style={{ background: open ? 'transparent' : 'var(--card)', border: '1px solid var(--line)' }}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs" style={{ color: 'var(--sage)' }}>
                      {r.goal}
                    </span>
                    <span className="shrink-0 text-[11px]" style={{ color: 'var(--sub)' }}>
                      {clock(r.createdAt)} {open ? '收起' : '展开'}
                    </span>
                  </div>
                  <p
                    className="mt-1 truncate text-xs"
                    style={{ color: 'var(--ink)' }}
                  >
                    「{preview}」
                  </p>
                </button>

                {open && (
                  <div className="mt-2 space-y-2 px-2 pb-2">
                    <div className="space-y-1.5 rounded-xl px-2 py-2" style={{ background: 'var(--bg)' }}>
                      <p className="text-center text-[11px]" style={{ color: 'var(--sub)' }}>
                        这次分析的聊天 · 目的「{r.goal}」
                      </p>
                      {r.messages.map((m) => (
                        <Bubble key={m.id} msg={m} avatar={m.who === 'me' ? '我' : nickname.slice(0, 1)} />
                      ))}
                    </div>

                    <div className="rounded-xl border px-3 py-2" style={{ borderColor: 'var(--line)' }}>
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

                    <div
                      className="rounded-xl border px-3 py-2"
                      style={{ background: '#fff5f2', borderColor: 'var(--accent)' }}
                    >
                      <p className="text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
                        千万别这么回
                      </p>
                      <p className="mt-1 text-xs" style={{ color: 'var(--ink)' }}>
                        {r.result.trap.content}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => r.id != null && onDelete(r.id)}
                      className="w-full rounded-lg py-2 text-[11px]"
                      style={{ color: 'var(--sub)' }}
                    >
                      删掉这条记录
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
