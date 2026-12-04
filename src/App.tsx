import { useCallback, useEffect, useRef, useState } from 'react'
import { db, PROFILE_ID } from './db'
import {
  EMPTY_PROFILE,
  normalizeChoice,
  PRESET_ROLES,
  type Contact,
  type ContactInput,
  type Profile,
} from './types'
import { DEMO_CONTACTS } from './data/demoSeed'
import ContactList from './components/ContactList'
import ContactForm from './components/ContactForm'
import ContactDetail from './components/ContactDetail'
import ProfileCard from './components/ProfileCard'
import WeeklySummary from './components/WeeklySummary'
import HistoryPage from './components/HistoryPage'
import Cover from './components/Cover'
import Shell, { type ShellView } from './components/Shell'

/**
 * 一级页由 Shell 的导航决定；detail / new 是二级页，只从 chat、demo 里进，
 * 记着从哪儿来的，返回时回原处。
 */
type View =
  | { name: Exclude<ShellView, 'history'> }
  | { name: 'history'; contactId?: number }
  | { name: 'detail'; id: number; from: 'chat' | 'demo' | 'history' }
  | { name: 'new' }

/** 演示数据在库里带这两个字段；聊天模式只看没有它们的那部分。 */
function isDemoRow(c: Contact): boolean {
  return Boolean(c.demoChat || c.demoResult)
}

/**
 * 一级页名 → 视图。历史记录单独一支，因为它是唯一会带过滤参数的页面。
 */
function navTo(name: ShellView): View {
  return name === 'history' ? { name: 'history' } : { name }
}

export default function App() {
  const [view, setView] = useState<View>({ name: 'chat' })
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
      setView({ name: 'chat' })
    } catch {
      setError('保存失败，数据没有写进去。请检查浏览器存储权限后重试。')
    }
  }

  async function handleSaveProfile(next: Profile) {
    try {
      await db.profile.put({ id: PROFILE_ID, ...next })
      await refresh()
      setView({ name: 'chat' })
    } catch {
      setError('画像保存失败。请检查浏览器存储权限后重试。')
    }
  }

  async function handleUpdateContact(contactId: number, input: ContactInput) {
    await db.contacts.update(contactId, {
      nickname: input.nickname,
      relation: input.relation,
      theirGender: input.theirGender,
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

  /**
   * 灌入四段示例关系。只动「演示行」（带 demoChat / demoResult 的那几条）：
   * 先删掉上次的演示行，再按 DEMO_CONTACTS 重新写一遍。
   *
   * 也就是说它不碰你自己建的关系，也不碰全局画像 —— 演示页和聊天模式互不影响。
   * 这样这一步是可逆的：清空本地数据或离开演示页，你原来的关系还在。
   */
  const seedDemo = useCallback(async () => {
    try {
      const now = Date.now()
      await db.transaction('rw', db.contacts, async () => {
        const all = await db.contacts.toArray()
        const demoIds = all.filter(isDemoRow).map((c) => c.id)
        if (demoIds.length > 0) await db.contacts.bulkDelete(demoIds)

        for (let i = 0; i < DEMO_CONTACTS.length; i += 1) {
          const d = DEMO_CONTACTS[i]
          await db.contacts.add({
            nickname: d.nickname,
            relation: normalizeChoice(d.relation, PRESET_ROLES),
            goal: { value: d.goal, isCustom: false },
            createdAt: now - i * 1000,
            updatedAt: now - i * 1000,
            demoChat: d.chat,
            demoResult: d.result,
          })
        }
      })
      await refresh()
    } catch {
      setError('灌入示例数据失败，已保持原状。请检查浏览器存储权限。')
    }
  }, [refresh])

  // 进演示模式就灌一次；离开这个分支（包括从演示里进去的详情页）再回来时重新灌。
  const seededForDemo = useRef(false)
  const inDemoBranch =
    view.name === 'demo' || (view.name === 'detail' && view.from === 'demo')

  useEffect(() => {
    if (!inDemoBranch) {
      seededForDemo.current = false
      return
    }
    if (view.name !== 'demo' || seededForDemo.current) return
    seededForDemo.current = true
    void seedDemo()
  }, [inDemoBranch, view.name, seedDemo])

  async function handleClearData() {
    const ok = window.confirm(
      '清空后，这台设备上保存的所有关系（含演示数据）都会消失，且找不回来。确定吗？',
    )
    if (!ok) return
    try {
      // 只清关系，画像留着——下次新建还能直接用。
      await db.contacts.clear()
      await refresh()
      setView({ name: 'chat' })
    } catch {
      setError('清空失败。请检查浏览器存储权限后重试。')
    }
  }

  // 聊天模式只看你自己建的关系；演示页只看四段示例。两边各喂各的，互不串。
  const myContacts = contacts.filter((c) => !isDemoRow(c))
  const demoRows = contacts.filter(isDemoRow)

  const opened =
    view.name === 'detail' ? contacts.find((c) => c.id === view.id) ?? null : null

  // 二级页把高亮折算回它所属的一级页。
  const activeNav: ShellView =
    view.name === 'detail' ? view.from : view.name === 'new' ? 'chat' : view.name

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
    <Shell
      active={activeNav}
      onNavigate={(next) => setView(navTo(next))}
      showMobileSettings={view.name !== 'detail' && view.name !== 'new'}
    >
      {error && (
        <div
          className="sketch-box mb-4 px-4 py-3 text-xs leading-relaxed"
          style={{ color: 'var(--accent)' }}
          role="alert"
        >
          {error}
        </div>
      )}

      {view.name === 'profile' && (
        <ProfileCard
          key="global-profile"
          title="我的画像"
          subtitle="该画像设置作用于全局。没单独设过的关系都用这一份。"
          initial={profile}
          saveLabel="保存"
          onSave={handleSaveProfile}
          onCancel={() => setView({ name: 'chat' })}
        />
      )}

      {view.name === 'chat' && (
        <ContactList
          contacts={myContacts}
          loading={loading}
          onNew={() => setView({ name: 'new' })}
          onOpen={(id) => setView({ name: 'detail', id, from: 'chat' })}
        />
      )}

      {view.name === 'demo' && (
        <div className="w-full">
          <p className="mb-4 text-xs leading-relaxed" style={{ color: 'var(--sub)' }}>
            这四段是示例关系，只出现在这一页；聊天模式里你自己建的关系不受影响。
          </p>
          <ContactList
            contacts={demoRows}
            loading={loading}
            onNew={() => setView({ name: 'new' })}
            onOpen={(id) => setView({ name: 'detail', id, from: 'demo' })}
          />
        </div>
      )}

      {view.name === 'weekly' && (
        <WeeklySummary onGoChat={() => setView({ name: 'chat' })} />
      )}

      {view.name === 'liukanshan' && (
        <div className="sketch-box w-full px-6 py-16 text-center">
          <p className="text-sm" style={{ color: 'var(--sub)' }}>
            还没做好
          </p>
        </div>
      )}

      {view.name === 'settings' && (
        <section className="mx-auto w-full max-w-sm">
          <h2 className="text-lg" style={{ color: 'var(--ink)' }}>
            设置
          </h2>

          <div className="sketch-box mt-3 px-5 py-5">
            <p className="text-sm" style={{ color: 'var(--ink)' }}>
              清空本地数据
            </p>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--sub)' }}>
              删掉这台设备上保存的所有关系（含演示数据），画像留着。
            </p>
            <button
              type="button"
              onClick={handleClearData}
              className="sketch-btn sketch-btn-primary mt-4 w-full px-4 py-3 text-sm"
            >
              清空本地数据
            </button>
          </div>

        </section>
      )}

      {view.name === 'history' && (
        <HistoryPage
          filterContactId={view.contactId}
          onOpenContact={(id) => setView({ name: 'detail', id, from: 'history' })}
        />
      )}

      {view.name === 'new' && (
        <div className="mx-auto w-full max-w-sm">
          <ContactForm onSubmit={handleCreate} onCancel={() => setView({ name: 'chat' })} />
        </div>
      )}

      {view.name === 'detail' &&
        (opened ? (
          <div className="mx-auto w-full max-w-sm">
            <ContactDetail
              key={opened.id}
              contact={opened}
              globalProfile={profile}
              onBack={() => setView(navTo(view.from))}
              onOpenHistory={() => setView({ name: 'history', contactId: opened.id })}
              onSaveOverride={(override) => handleSaveOverride(opened.id, override)}
              onUpdate={(input) => handleUpdateContact(opened.id, input)}
            />
          </div>
        ) : (
          <p className="text-sm" style={{ color: 'var(--sub)' }}>
            找不到这段关系，可能已被删除。
          </p>
        ))}
    </Shell>
  )
}
