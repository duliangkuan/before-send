import { useEffect, useRef, useState } from 'react'
import { ApiError, requestAnalyze } from '../api/analyze'
import type { AnalyzeResult } from '../shared/analyze'
import type { Contact, Profile } from '../types'
import ReplyCard from './ReplyCard'
import EvidenceLinks from './EvidenceLinks'

interface Props {
  contact: Contact
  profile: Profile
  onClose: () => void
}

/**
 * 拿最后一句「对方」说的话 + 关系类型去知乎搜。
 * 不能直接取最后一行——最后一句常常是我自己回的，搜自己的话没意义。
 */
function buildQuery(relation: string, chat: string): string {
  const lines = chat
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

  let picked = ''
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (/^我\s*[：:]/.test(lines[i])) continue
    picked = lines[i].replace(/^[^：:]{0,6}[：:]/, '')
    break
  }
  if (!picked) picked = lines[lines.length - 1] ?? ''

  const q = `${relation} ${picked.slice(0, 20)}`.trim()
  return q || relation
}

const EMOJI: Record<string, string> = {
  冷淡: '😐',
  敷衍: '😶',
  烦躁: '😤',
  生气: '😠',
  愤怒: '😠',
  委屈: '😔',
  试探: '👀',
  讨好: '🥺',
  疏远: '🙂',
  开心: '😄',
  焦虑: '😰',
  平静: '😌',
  期待: '🙂',
  无奈: '😑',
}

function emojiFor(emotion: string): string {
  // 先精确命中，再退到包含匹配。子串优先会出「不太开心 → 😄」这种笑话。
  if (EMOJI[emotion]) return EMOJI[emotion]
  const bitter = Object.keys(EMOJI)
    .filter((k) => emotion.includes(k))
    .sort((a, b) => b.length - a.length)
  return bitter.length ? EMOJI[bitter[0]] : '💬'
}

export default function AnalyzeSheet({ contact, profile, onClose }: Props) {
  const [chat, setChat] = useState(contact.demoChat ?? '')
  const [loading, setLoading] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [result, setResult] = useState<AnalyzeResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<number | null>(null)
  const resultRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!loading) {
      setSeconds(0)
      return
    }
    const started = Date.now()
    timer.current = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - started) / 1000))
    }, 1000)
    return () => {
      if (timer.current) window.clearInterval(timer.current)
    }
  }, [loading])

  // 手机上出结果时页面还停在按钮那里，不滚一下用户看不见，会以为没反应。
  useEffect(() => {
    if (result) {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [result])

  async function run() {
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const res = await requestAnalyze({
        chat: chat.trim(),
        contact: {
          nickname: contact.nickname,
          relation: contact.relation.value,
          relationIsCustom: contact.relation.isCustom,
          goal: contact.goal.value,
          goalIsCustom: contact.goal.isCustom,
        },
        profile: {
          gender: profile.gender,
          mbti: profile.mbti,
          personality: profile.personality,
          habits: profile.habits,
          minefields: profile.minefields,
        },
      })
      setResult(res)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '出了点问题，再试一次。')
    } finally {
      setLoading(false)
    }
  }

  const canRun = chat.trim().length >= 4 && !loading

  return (
    <section className="w-full max-w-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-medium" style={{ color: 'var(--ink)' }}>
          发给「{contact.nickname}」之前
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="-my-2 rounded-lg py-2 pl-3 text-xs"
          style={{ color: 'var(--sub)' }}
        >
          ← 返回
        </button>
      </div>

      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--sub)' }}>
        把这会儿的聊天贴进来（最近十来条就够）。
      </p>

      <textarea
        value={chat}
        onChange={(e) => setChat(e.target.value)}
        rows={5}
        placeholder={'他：在开会，晚点说\n我：好'}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="mt-3 w-full resize-none rounded-xl border px-4 py-3 leading-relaxed outline-none"
        style={{ background: '#fff', borderColor: 'var(--line)', color: 'var(--ink)' }}
      />

      <button
        type="button"
        onClick={run}
        disabled={!canRun}
        className="mt-3 w-full rounded-xl px-4 py-3 text-sm font-medium disabled:opacity-40"
        style={{ background: 'var(--accent)', color: '#fffdf9' }}
      >
        {loading ? `正在看… ${seconds}s` : '看看该怎么回'}
      </button>

      {error && (
        <div
          className="mt-3 rounded-xl border px-4 py-3 text-xs leading-relaxed"
          style={{ borderColor: 'var(--accent)', color: 'var(--accent)', background: '#fff6f2' }}
          role="alert"
        >
          {error}
        </div>
      )}

      {result && (
        <div ref={resultRef} className="mt-5 space-y-3 scroll-mt-4">
          <div
            className="rounded-xl border px-4 py-3"
            style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
          >
            <p className="text-xs" style={{ color: 'var(--sub)' }}>
              他这句话在干什么
            </p>
            <p className="mt-1 text-sm font-medium" style={{ color: 'var(--ink)' }}>
              {result.intent.verdict}
            </p>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--sub)' }}>
              {result.intent.note}
            </p>
          </div>

          <div
            className="rounded-xl border px-4 py-3"
            style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs" style={{ color: 'var(--sub)' }}>
                他现在的情绪
              </p>
              <span className="text-base">{emojiFor(result.signal.emotion)}</span>
            </div>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink)' }}>
              {result.signal.emotion}
            </p>
            <div
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
              style={{ background: 'var(--line)' }}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.round(result.signal.strength * 100)}%`,
                  background: 'var(--warm)',
                }}
              />
            </div>
          </div>

          <div
            className="rounded-xl border px-4 py-3"
            style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
          >
            <p className="text-xs" style={{ color: 'var(--sub)' }}>
              凭什么这么判断（原文依据）
            </p>
            <ul className="mt-2 space-y-2">
              {result.evidence.map((e, i) => (
                <li key={i} className="text-xs leading-relaxed">
                  <span style={{ color: 'var(--ink)' }}>「{e.quote}」</span>
                  <span className="ml-1" style={{ color: 'var(--sub)' }}>
                    — {e.why}
                  </span>
                </li>
              ))}
            </ul>

            <EvidenceLinks query={buildQuery(contact.relation.value, chat)} />
          </div>

          <div className="space-y-2">
            <p className="text-xs" style={{ color: 'var(--sub)' }}>
              三条不同的路
            </p>
            {result.replies.map((r, i) => (
              <ReplyCard key={`${r.tone}-${i}`} option={r} index={i} />
            ))}
          </div>

          <div
            className="rounded-xl border px-4 py-3"
            style={{ background: '#fff5f2', borderColor: 'var(--accent)' }}
          >
            <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
              千万别这么回
            </p>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink)' }}>
              {result.trap.content}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--accent)' }}>
              {result.trap.why}
            </p>
          </div>

          <p className="pt-1 text-center text-xs" style={{ color: 'var(--sub)' }}>
            最后那一下，还是你自己按。
          </p>
        </div>
      )}
    </section>
  )
}
