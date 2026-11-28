import { useState } from 'react'
import type { ReplyOption } from '../shared/analyze'

const TONE_STYLE: Record<string, { accent: string; bg: string }> = {
  稳妥: { accent: 'var(--sage)', bg: '#f3f6f3' },
  主动: { accent: 'var(--accent)', bg: '#fff6f2' },
  降温: { accent: 'var(--warm)', bg: '#fdf7ef' },
}

interface Props {
  option: ReplyOption
  index: number
}

export default function ReplyCard({ option, index }: Props) {
  const [copied, setCopied] = useState(false)
  const style = TONE_STYLE[option.tone] ?? {
    accent: 'var(--ink)',
    bg: 'var(--card)',
  }

  async function copy() {
    const text = option.content
    // 安全上下文（localhost / https）用标准 API；手机走局域网 IP 时它是 undefined，
    // 退回到老办法。两条路都失败就给用户一句人话，不要静默。
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1500)
        return
      }
    } catch {
      /* 继续走降级 */
    }

    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.top = '-1000px'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(ok)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div
      className="rounded-xl border px-4 py-3"
      style={{ background: style.bg, borderColor: 'var(--line)' }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium" style={{ color: style.accent }}>
          {index + 1}. {option.tone}
        </span>
        <button
          type="button"
          onClick={copy}
          className="-mr-1 rounded-lg px-3 py-2 text-xs"
          style={{ color: copied ? 'var(--sage)' : 'var(--sub)' }}
        >
          {copied ? '已复制' : '复制'}
        </button>
      </div>

      <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--ink)' }}>
        {option.content}
      </p>

      <p
        className="mt-2 border-t pt-2 text-xs leading-relaxed"
        style={{ borderColor: 'var(--line)', color: 'var(--sub)' }}
      >
        发出去之后：{option.cost}
      </p>
    </div>
  )
}
