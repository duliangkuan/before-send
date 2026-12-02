import { useCallback, useEffect, useState } from 'react'
import { db, PROFILE_ID } from './db'
import { EMPTY_PROFILE, type Contact, type ContactInput, type Profile } from './types'
import { DEMO_CONTACTS, DEMO_PROFILE } from './data/demoSeed'
import ContactList from './components/ContactList'
import ContactForm from './components/ContactForm'
import ContactDetail from './components/ContactDetail'
import ProfileCard from './components/ProfileCard'
import Cover from './components/Cover'

type View = { name: 'list' } | { name: 'new' } | { name: 'detail'; id: number } | { name: 'profile' }

export default function App() {
  const [view, setView] = useState<View>({ name: 'list' })
  const [contacts, setContacts] = useState<Contact[]>([])
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const [rows, saved] = await Promise.all([db.contacts.toArray(), db.profile.get(PROFILE_ID)])
    rows.sort((a, b) => b.createdAt - a.createdAt)
    setContacts(rows)
    setProfile(saved ? { ...EMPTY_PROFILE, ...saved } : EMPTY_PROFILE)
    setError(null)
  }, [])

  useEffect(() => {
    refresh()
      .catch(() => {
        setError('读不到本机数据。请确认没有用无痕窗口，且浏览器允许本站存储。')
      })
      .finally(() => setLoading(false))
  }, [refresh])

  // 封面：每个标签页只挡一次；录视频想再看，开新标签页即可。
  const [showCover, setShowCover] = useState(() => {
    try {
      return sessionStorage.getItem('kanshan-cover-seen') !== '1'
    } catch {
      return true
    }
  })

  async function handleCreate(input: ContactInput) {
    const now = Date.now()
    try {
      await db.contacts.add({ ...input, createdAt: now, updatedAt: now })
      await refresh()
      setView({ name: 'list' })
    } catch {
      setError('保存失败，数据没有写进去。请检查浏览器存储权限后重试。')
    }
  }

  async function handleSaveProfile(next: Profile) {
    try {
      await db.profile.put({ id: PROFILE_ID, ...next })
      await refresh()
      setView({ name: 'list' })
    } catch {
      setError('画像保存失败。请检查浏览器存储权限后重试。')
    }
  }

  async function handleUpdateContact(contactId: number, input: ContactInput) {
    await db.contacts.update(contactId, {
      nickname: input.nickname,
      relation: input.relation,
      goal: input.goal,
      updatedAt: Date.now(),
    })
    setContacts(await db.contacts.toArray())
  }
  async function handleSaveOverride(contactId: number, override: Partial<Profile> | undefined) {
    try {
      await db.contacts.update(contactId, {
        profileOverride: override,
        updatedAt: Date.now(),
      })
      await refresh()
    } catch {
      setError('局部画像保存失败。请检查浏览器存储权限后重试。')
    }
  }

  async function handleSeedDemo() {
    const ok = window.confirm(
      '演示模式会用四段示例关系替换现在所有的关系记录，也会把「我的画像」换成示例画像。确定吗？',
    )
    if (!ok) return
    try {
      const now = Date.now()
      // 放在一个事务里：要么全灌进去，要么一条都不动。
      // 否则中途失败会变成「原数据已删、只灌了一半」。
      await db.transaction('rw', db.contacts, db.profile, async () => {
        await db.contacts.clear()
        await db.profile.put({ id: PROFILE_ID, ...DEMO_PROFILE })
        for (let i = 0; i < DEMO_CONTACTS.length; i += 1) {
          const d = DEMO_CONTACTS[i]
          await db.contacts.add({
            nickname: d.nickname,
            relation: { value: d.relation, isCustom: false },
            goal: { value: d.goal, isCustom: false },
            createdAt: now - i * 1000,
            updatedAt: now - i * 1000,
            demoChat: d.chat,
          })
        }
      })
      await refresh()
      setView({ name: 'list' })
    } catch {
      setError('灌入示例数据失败，已保持原状。请检查浏览器存储权限。')
    }
  }

  const opened =
    view.name === 'detail' ? contacts.find((c) => c.id === view.id) ?? null : null

  if (showCover) {
    return (
      <Cover
        onEnter={() => {
          try {
            sessionStorage.setItem('kanshan-cover-seen', '1')
          } catch {
            /* 隐私模式下存不了，忽略 */
          }
          setShowCover(false)
        }}
      />
    )
  }
  return (
    <div className="min-h-full flex flex-col">
      <header className="px-4 sm:px-6 pt-8 sm:pt-10 pb-2">
        <h1 className="text-2xl font-semibold tracking-wide" style={{ color: 'var(--ink)' }}>
          看山鉴
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--sub)' }}>
          一叶知秋，一言鉴心。
        </p>
      </header>

      {error && (
        <div className="px-4 sm:px-6 pt-4">
          <div
            className="mx-auto w-full max-w-sm rounded-xl border px-4 py-3 text-xs leading-relaxed"
            style={{ borderColor: 'var(--accent)', color: 'var(--accent)', background: '#fff6f2' }}
            role="alert"
          >
            {error}
          </div>
        </div>
      )}

      {/*
        items-start 在小屏是必须的：内容比屏幕高时，
        items-center 会让顶部溢出且滚不到。
        桌面屏够高，才回到垂直居中。
      */}
      <main className="flex-1 px-4 sm:px-6 flex justify-center items-start sm:items-center py-6 sm:py-8">
        {view.name === 'list' && (
          <ContactList
            contacts={contacts}
            loading={loading}
            profile={profile}
            onNew={() => setView({ name: 'new' })}
            onOpen={(id) => setView({ name: 'detail', id })}
            onEditProfile={() => setView({ name: 'profile' })}
            onSeedDemo={handleSeedDemo}
          />
        )}

        {view.name === 'new' && (
          <ContactForm onSubmit={handleCreate} onCancel={() => setView({ name: 'list' })} />
        )}

        {view.name === 'profile' && (
          <ProfileCard
            key="global-profile"
            title="我的画像"
            subtitle="全局一份。改动会作用于所有没单独设过的关系。"
            initial={profile}
            saveLabel="保存"
            onSave={handleSaveProfile}
            onCancel={() => setView({ name: 'list' })}
          />
        )}

        {view.name === 'detail' &&
          (opened ? (
            <ContactDetail
              key={opened.id}
              contact={opened}
              globalProfile={profile}
              onBack={() => setView({ name: 'list' })}
              onSaveOverride={(override) => handleSaveOverride(opened.id, override)}
              onUpdate={(input) => handleUpdateContact(opened.id, input)}
            />
          ) : (
            <p className="text-sm" style={{ color: 'var(--sub)' }}>
              找不到这段关系，可能已被删除。
            </p>
          ))}
      </main>

      <footer
        className="safe-bottom px-4 sm:px-6 pt-2 text-center text-xs"
        style={{ color: 'var(--sub)' }}
      >
        关系档案只存在这台设备的浏览器里
      </footer>
    </div>
  )
}
