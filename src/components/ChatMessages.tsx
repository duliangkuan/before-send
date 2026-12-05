import type { ChatMessage } from '../types'

interface Props {
  messages: ChatMessage[]
  onChange: (next: ChatMessage[]) => void
}

/**
 * 消息气泡确认列表。
 * 猜错不要紧 —— 点一下气泡就在「我」和「对方」之间切换。
 */
export default function ChatMessages({ messages, onChange }: Props) {
  function toggle(id: string) {
    onChange(
      messages.map((m) => (m.id === id ? { ...m, who: m.who === 'me' ? 'them' : 'me' } : m)),
    )
  }

  function flipAll() {
    onChange(messages.map((m) => ({ ...m, who: m.who === 'me' ? 'them' : 'me' })))
  }

  if (messages.length === 0) {
    return null
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-xs" style={{ color: 'var(--sub)' }}>
          点一下气泡，切换是谁说的
        </p>
        <button
          type="button"
          onClick={flipAll}
          className="-my-1 rounded-lg px-2 py-2 text-xs"
          style={{ color: 'var(--sage)' }}
        >
          全部反转
        </button>
      </div>

      <div className="mt-2 space-y-2">
        {messages.map((m) => {
          const isMe = m.who === 'me'
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => toggle(m.id)}
              className={`block w-fit max-w-[85%] rounded-2xl px-3 py-2 text-left text-sm leading-relaxed sm:max-w-[65%] sm:px-5 sm:py-3 sm:text-base ${
                isMe ? 'ml-auto' : 'mr-auto'
              }`}
              style={
                isMe
                  ? { background: 'var(--accent)', color: '#fffdf9' }
                  : {
                      background: 'var(--card)',
                      border: '1px solid var(--line)',
                      color: 'var(--ink)',
                    }
              }
            >
              <span
                className="block text-[10px] leading-none"
                style={{ opacity: isMe ? 0.75 : 0.55 }}
              >
                {isMe ? '我' : '对方'}
              </span>
              <span className="mt-1 block">{m.text}</span>
            </button>
          )
        })}
      </div>

      <p className="mt-2 text-[11px]" style={{ color: 'var(--sub)' }}>
        共 {messages.length} 条 · 左边是对方，右边是我
      </p>
    </div>
  )
}
