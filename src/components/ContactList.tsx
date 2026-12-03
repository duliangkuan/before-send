import type { Contact } from '../types'

interface Props {
  contacts: Contact[]
  loading: boolean
  onNew: () => void
  onOpen: (id: number) => void
}

/**
 * 关系列表。聊天模式与演示模式共用同一份。
 * 画像入口和演示入口都在导航里，所以这里只做列表 + 新建。
 */
export default function ContactList({ contacts, loading, onNew, onOpen }: Props) {
  if (loading) {
    return (
      <section
        className="sketch-box w-full px-6 py-10 text-center text-sm"
        style={{ color: 'var(--sub)' }}
      >
        正在读取本机数据…
      </section>
    )
  }

  if (contacts.length === 0) {
    return (
      <section className="w-full">
        <div className="sketch-box px-6 py-12 text-center">
          <p className="text-lg" style={{ color: 'var(--ink)' }}>
            还没有关系
          </p>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--sub)' }}>
            新建一段，从第一个人开始。
          </p>
          <button
            type="button"
            onClick={onNew}
            className="sketch-btn sketch-btn-primary mt-7 w-full px-4 py-3 text-sm"
          >
            新建一段关系
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="w-full">
      <ul className="space-y-3">
        {contacts.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onOpen(c.id)}
              className="sketch-box w-full px-5 py-4 text-left"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-base" style={{ color: 'var(--ink)' }}>
                  {c.nickname}
                </span>
                <span className="shrink-0 text-xs" style={{ color: 'var(--sub)' }}>
                  {c.relation.value}
                </span>
              </div>
              {c.profileOverride && (
                <p className="mt-1 text-xs" style={{ color: 'var(--accent)' }}>
                  · 画像单独设过
                </p>
              )}
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onNew}
        className="sketch-btn sketch-btn-primary mt-4 w-full px-4 py-3 text-sm"
      >
        新建一段关系
      </button>
    </section>
  )
}
