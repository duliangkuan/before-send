import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, requestAnalyze } from '../api/analyze'
import type { AnalyzeResult } from '../shared/analyze'
import {
  formatChatForModel,
  GOAL_OPTIONS,
  makePreset,
  parseChatText,
  type ChatMessage,
  type ChoiceValue,
  type Contact,
  type Profile,
} from '../types'
import ChoiceField from './ChoiceField'
import { recognizeChatImage } from '../ocr/recognize'
import { db } from '../db'
import ReplyCard from './ReplyCard'
import EvidenceLinks from './EvidenceLinks'
import ChatMessages from './ChatMessages'

const goalGroups = [
  {
    group: '这段对话你想达成什么',
    options: GOAL_OPTIONS.map((g) => ({ value: g.value, hint: g.hint })),
  },
]

interface Props {
  contact: Contact
  profile: Profile
  onClose: () => void
  /** 存下一条历史后通知外层刷新。 */
  onSaved?: () => void
}

/**
 * 知乎检索词。
 *
 * 以前是「关系 + 对方最后一句的前 20 字」，本质是把聊天原话切一刀，
 * 知乎只能命中「吃饭」「累」这种字面词，返回的文章跟语境无关。
 * 现在优先用判断段给的 searchQuery（它读过语境，会写成一句问题），
 * 拿不到才退回「关系 情绪 判断 怎么回复」这种模板。
 */
function buildQuery(input: {
  searchQuery?: string
  relation: string
  verdict: string
  emotion: string
  messages: ChatMessage[]
}): string {
  const fromModel = (input.searchQuery ?? '').replace(/\s+/g, ' ').trim()
  if (fromModel.length >= 4) return fromModel.slice(0, 20)

  const parts = [input.relation, input.emotion, input.verdict].filter((s) => s && s.trim())
  if (parts.length >= 2) return `${parts.join(' ')} 怎么回复`.slice(0, 20)

  // 连判断都没有（极少见）：只取最后一句的关键词，别整句丢过去。
  for (let i = input.messages.length - 1; i >= 0; i -= 1) {
    if (input.messages[i].who === 'them') return input.messages[i].text.slice(0, 10)
  }
  return input.relation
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
  if (EMOJI[emotion]) return EMOJI[emotion]
  const bitter = Object.keys(EMOJI)
    .filter((k) => emotion.includes(k))
    .sort((a, b) => b.length - a.length)
  return bitter.length ? EMOJI[bitter[0]] : '💬'
}

export default function AnalyzeSheet({ contact, profile, onClose, onSaved }: Props) {
  const demoMessages = useMemo(
    () => (contact.demoChat ? parseChatText(contact.demoChat) : []),
    [contact.demoChat],
  )

  const [chat, setChat] = useState('')
  // 目的属于这一次对话，不写到卡片上；老卡片里存过就拿来当默认值。
  const [goal, setGoal] = useState<ChoiceValue>(contact.goal ?? makePreset('看懂'))
  const [messages, setMessages] = useState<ChatMessage[]>(demoMessages)
  // 演示数据直接进确认态；真实场景让用户先贴、再确认发言人
  const [confirming, setConfirming] = useState(demoMessages.length > 0)
  const [loading, setLoading] = useState(false)
  const [seconds, setSeconds] = useState(0)
  // 预置结果不预先显示：仍然要用户点「看看该怎么回」，只是那一刻不请求接口。
  const [result, setResult] = useState<AnalyzeResult | null>(null)
  const [demoActive, setDemoActive] = useState(Boolean(contact.demoResult))
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<number | null>(null)
  const resultRef = useRef<HTMLDivElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const [ocrRunning, setOcrRunning] = useState(false)
  const [ocrLabel, setOcrLabel] = useState('')
  const [ocrRatio, setOcrRatio] = useState(0)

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

  function toConfirm() {
    const parsed = parseChatText(chat)
    if (parsed.length === 0) return
    setMessages(parsed)
    setConfirming(true)
    setError(null)
  }

  const handleImage = useCallback(async (file: File) => {
    setOcrRunning(true)
    setOcrLabel('正在处理截图…')
    setOcrRatio(0.1)
    setError(null)
    try {
      const lines = await recognizeChatImage(file, (p) => {
        setOcrLabel(p.label)
        setOcrRatio(p.ratio)
      })
      if (lines.length === 0) {
        setError('这张图里没读出聊天内容。换一张更清晰的截图，或者直接粘贴文字。')
        return
      }
      setMessages(lines.map((l, i) => ({ id: `img-${i}`, who: l.who, text: l.text })))
      setConfirming(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : '读图失败了，可以直接粘贴文字。')
    } finally {
      setOcrRunning(false)
    }
  }, [])

  // 直接 Ctrl+V 粘贴截图，不用先存成文件再选。
  // 必须放在 handleImage 定义之后 —— 否则 useCallback 还没赋值就被引用了。
  useEffect(() => {
    if (confirming || ocrRunning) return

    function onPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of Array.from(items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            e.preventDefault()
            void handleImage(file)
            return
          }
        }
      }
    }

    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [confirming, ocrRunning, handleImage])

  async function run() {
    // 演示卡片：直接展示预置结果，不花模型调用。
    if (demoActive && contact.demoResult) {
      setResult(contact.demoResult)
      return
    }
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const res = await requestAnalyze({
        chat: formatChatForModel(messages),
        contact: {
          nickname: contact.nickname,
          relation: contact.relation.value,
          relationIsCustom: contact.relation.isCustom,
          goal: goal.value,
          goalIsCustom: goal.isCustom,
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

      // 留痕：成功才写，失败不写。写不进去也不该让这次结果消失。
      try {
        await db.analyses.add({
          contactId: contact.id,
          createdAt: Date.now(),
          goal: goal.value,
          nickname: contact.nickname,
          relation: contact.relation.value,
          messages,
          result: res,
        })
        onSaved?.()
      } catch (err) {
        console.warn('[history] 这条记录没存上', err)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '出了点问题，再试一次。')
    } finally {
      setLoading(false)
    }
  }

  const canRun = messages.length > 0 && !loading

  // 两屏都要有：粘贴页和确认页。只放在粘贴页的话，贴完点「下一步」就看不到了。
  const goalPicker = (
    <div
      className="mt-3 rounded-xl border px-4 py-3 sm:mt-5 sm:px-6 sm:py-6"
      style={{ borderColor: 'var(--line)' }}
    >
      <ChoiceField
        label="这段对话你想达成什么"
        groups={goalGroups}
        value={goal}
        onChange={setGoal}
        customPlaceholder="比如：只想别吵起来"
      />
      <p className="mt-2 text-[11px] leading-relaxed" style={{ color: 'var(--sub)' }}>
        只对这一次分析生效，不会改到「{contact.nickname}」那张卡上。
      </p>
    </div>
  )

  return (
    <section className="w-full">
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

      {!confirming && (
        <>
          {goalPicker}


          <p className="mt-1 text-xs leading-relaxed sm:mt-2 sm:text-sm" style={{ color: 'var(--sub)' }}>
            贴聊天文字，或者直接 <span style={{ color: 'var(--sage)' }}>Ctrl+V 粘贴一张聊天截图</span>。
            不用加「我：」「TA：」，下一步会让你确认。
          </p>

          <textarea
            value={chat}
            onChange={(e) => { setChat(e.target.value); setDemoActive(false) }}
            rows={5}
            placeholder={'在开会，晚点说\n李总，方案我改完了'}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="mt-3 w-full resize-none rounded-xl border px-4 py-3 leading-relaxed outline-none sm:mt-4 sm:px-5 sm:py-4"
            style={{ background: '#fff', borderColor: 'var(--line)', color: 'var(--ink)' }}
          />

          <button
            type="button"
            onClick={toConfirm}
            disabled={chat.trim().length < 2 || ocrRunning}
            className="mt-3 w-full rounded-xl px-4 py-3 text-sm font-medium disabled:opacity-40 sm:mt-4 sm:py-4"
            style={{ background: 'var(--accent)', color: '#fffdf9' }}
          >
            下一步：确认谁说的
          </button>

          <div className="mt-3 flex items-center gap-3 sm:mt-5">
            <span className="h-px flex-1" style={{ background: 'var(--line)' }} />
            <span className="text-[11px]" style={{ color: 'var(--sub)' }}>
              或者
            </span>
            <span className="h-px flex-1" style={{ background: 'var(--line)' }} />
          </div>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={ocrRunning}
            className="mt-3 w-full rounded-xl border px-4 py-3 text-sm disabled:opacity-40 sm:mt-4 sm:py-4"
            style={{
              borderColor: 'var(--line)',
              color: 'var(--sage)',
              background: 'transparent',
            }}
          >
            {ocrRunning ? '正在识别截图…' : '上传聊天截图'}
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void handleImage(f)
              e.target.value = ''
            }}
          />

          {ocrRunning && (
            <div className="mt-3">
              <p className="text-[11px]" style={{ color: 'var(--sub)' }}>
                {ocrLabel} {Math.round(ocrRatio * 100)}%
              </p>
              <div
                className="mt-1 h-1.5 w-full overflow-hidden rounded-full"
                style={{ background: 'var(--line)' }}
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${Math.max(4, Math.round(ocrRatio * 100))}%`,
                    background: 'var(--sage)',
                  }}
                />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed" style={{ color: 'var(--sub)' }}>
                正在把截图交给模型读，一般几秒钟。
              </p>
            </div>
          )}
        </>
      )}

      {confirming && (
        <>
          {goalPicker}

          <p className="mt-1 text-xs leading-relaxed sm:mt-2 sm:text-sm" style={{ color: 'var(--sub)' }}>
            我猜了一个顺序，不对就点一下改。
          </p>

          <div className="mt-3 sm:mt-5">
            <ChatMessages messages={messages} onChange={(m) => { setMessages(m); setDemoActive(false) }} />
          </div>

          <div className="mt-3 flex gap-2 sm:mt-6">
            <button
              type="button"
              onClick={() => {
                setConfirming(false)
                setResult(null)
                setError(null)
              }}
              className="rounded-xl border px-4 py-3 text-sm sm:px-6 sm:py-4"
              style={{ borderColor: 'var(--line)', color: 'var(--sub)', background: 'transparent' }}
            >
              重新贴
            </button>
            <button
              type="button"
              onClick={run}
              disabled={!canRun}
              className="flex-1 rounded-xl px-4 py-3 text-sm font-medium disabled:opacity-40 sm:px-6 sm:py-4"
              style={{ background: 'var(--accent)', color: '#fffdf9' }}
            >
              {loading ? `正在看… ${seconds}s` : '看看该怎么回'}
            </button>
          </div>
        </>
      )}

      {error && (
        <div
          className="mt-3 rounded-xl border px-4 py-3 text-xs leading-relaxed sm:mt-5 sm:px-6 sm:py-4"
          style={{ borderColor: 'var(--accent)', color: 'var(--accent)', background: '#fff6f2' }}
          role="alert"
        >
          {error}
        </div>
      )}

      {result && (
        <div ref={resultRef} className="mt-5 space-y-3 scroll-mt-4 sm:mt-8 sm:space-y-6">
          <div
            className="rounded-xl border px-4 py-3 sm:px-6 sm:py-5"
            style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
          >
            <p className="text-xs" style={{ color: 'var(--sub)' }}>
              TA 这句话在干什么
            </p>
            <p className="mt-1 text-sm font-medium" style={{ color: 'var(--ink)' }}>
              {result.intent.verdict}
            </p>
            {(() => {
              // 「信息不够，我猜的」这类要让人一眼看到：这是推断，不是原文结论。
              const guessy = /信息不够|我猜的|只能猜|不确定/.test(result.intent.note)
              return (
                <p
                  className="mt-1 text-xs leading-relaxed"
                  style={
                    guessy
                      ? {
                          color: 'var(--accent)',
                          background: '#fff5f2',
                          border: '1px solid var(--accent)',
                          borderRadius: 8,
                          padding: '6px 8px',
                          fontWeight: 500,
                        }
                      : { color: 'var(--sub)' }
                  }
                >
                  {guessy ? '⚠ ' : ''}
                  {result.intent.note}
                </p>
              )
            })()}
          </div>

          <div
            className="rounded-xl border px-4 py-3 sm:px-6 sm:py-5"
            style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs" style={{ color: 'var(--sub)' }}>
                TA 现在的情绪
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
            className="rounded-xl border px-4 py-3 sm:px-6 sm:py-5"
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

            <EvidenceLinks
              query={buildQuery({
                searchQuery: result.searchQuery,
                relation: contact.relation.value,
                verdict: result.intent.verdict,
                emotion: result.signal.emotion,
                messages,
              })}
              relation={contact.relation.value}
              goal={goal.value}
            />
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
            className="rounded-xl border px-4 py-3 sm:px-6 sm:py-5"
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
