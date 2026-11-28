import type { Contact, Profile } from '../types'

interface Props {
  contacts: Contact[]
  loading: boolean
  profile: Profile
  onNew: () => void
  onOpen: (id: number) => void
  onEditProfile: () => void
  onSeedDemo: () => void
}

export default function ContactList({
  contacts,
  loading,
  profile,
  onNew,
  onOpen,
  onEditProfile,
  onSeedDemo,
}: Props) {
  const profileHint =
    [profile.gender, profile.personality, profile.mbti].filter(Boolean).join(' · ') ||
    '还没填'

  const profileEntry = (
    <button
      type="button"
      onClick={onEditProfile}
      className="mb-3 flex w-full items-center justify-between rounded-2xl border px-5 py-4 text-left"
      style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
    >
      <span>
        <span className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
          我的画像
        </span>
        <span className="ml-2 text-xs" style={{ color: 'var(--sub)' }}>
          {profileHint}
        </span>
      </span>
      <span className="text-xs" style={{ color: 'var(--sub)' }}>
         ›
      </span>
    </button>
  )

  const demoButton = (
    <button
      type="button"
      onClick={onSeedDemo}
      className="mt-3 w-full rounded-xl border px-4 py-2.5 text-xs"
      style={{ borderColor: 'var(--line)', color: 'var(--sub)', background: 'transparent' }}
    >
      演示模式 · 一键灌入四段示例关系
    </button>
  )

  if (loading) {
    return (
      <section
        className="w-full max-w-sm rounded-2xl border px-6 py-10 text-center text-sm"
        style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--sub)' }}
      >
        正在读取本机数据…
      </section>
    )
  }

  if (contacts.length === 0) {
    return (
      <section className="w-full max-w-sm">
        {profileEntry}
        <div
          className="rounded-2xl border px-6 py-10 text-center"
          style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
        >
          <p className="text-base font-medium" style={{ color: 'var(--ink)' }}>
            还没有关系
          </p>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--sub)' }}>
            新建一段，从第一个人开始。
          </p>
          <button
            type="button"
            onClick={onNew}
            className="mt-7 w-full rounded-xl px-4 py-3 text-sm font-medium"
            style={{ background: 'var(--accent)', color: '#fffdf9' }}
          >
            新建一段关系
          </button>
        </div>
        {demoButton}
      </section>
    )
  }

  return (
    <section className="w-full max-w-sm">
      {profileEntry}

      <ul className="space-y-3">
        {contacts.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onOpen(c.id)}
              className="w-full rounded-2xl border px-5 py-4 text-left"
              style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-base font-medium" style={{ color: 'var(--ink)' }}>
                  {c.nickname}
                </span>
                <span className="shrink-0 text-xs" style={{ color: 'var(--sub)' }}>
                  {c.relation.value}
                </span>
              </div>
              <p className="mt-1 text-xs" style={{ color: 'var(--sage)' }}>
                {c.goal.value}
                {c.profileOverride && (
                  <span className="ml-2" style={{ color: 'var(--warm)' }}>
                    · 画像单独设过
                  </span>
                )}
              </p>
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onNew}
        className="mt-4 w-full rounded-xl px-4 py-3 text-sm font-medium"
        style={{ background: 'var(--accent)', color: '#fffdf9' }}
      >
        新建一段关系
      </button>

      {demoButton}
    </section>
  )
}
