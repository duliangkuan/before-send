import { useState } from 'react'
import type { ReplyOption } from '../shared/analyze'

/** 三档语气只用颜色区分在那一行小字上，卡片统一白底黑框，不再上暖色底。 */
const TONE_COLOR: Record<string, string> = {
  稳妥: 'var(--sage)',
  主动: 'var(--accent)',
  降温: 'var(--warm)',
}

interface Props {
  option: ReplyOption
  index: number
}

export default function ReplyCard({ option, index }: Props) {
  const [copied, setCopied] = useState(false)
  const toneColor = TONE_COLOR[option.tone] ?? 'var(--ink)'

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
    <div className="sketch-box px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs" style={{ color: toneColor }}>
          {index + 1}. {option.tone}
        </span>
        <button
          type="button"
          onClick={copy}
          className="sketch-btn px-3 py-1.5 text-xs"
          style={copied ? { color: 'var(--sage)' } : undefined}
        >
          {copied ? '已复制' : '复制'}
        </button>
      </div>

      <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--ink)' }}>
        {option.content}
      </p>

      <p
        className="mt-2 border-t-[1.4px] pt-2 text-xs leading-relaxed"
        style={{ borderColor: 'var(--line)', color: 'var(--sub)' }}
      >
        发出去之后：{option.cost}
      </p>
    </div>
  )
}
