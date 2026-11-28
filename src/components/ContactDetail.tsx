import { useState } from 'react'
import { diffProfile, resolveProfile, type Contact, type Profile } from '../types'
import ProfileCard from './ProfileCard'
import AnalyzeSheet from './AnalyzeSheet'

interface Props {
  contact: Contact
  globalProfile: Profile
  onBack: () => void
  onSaveOverride: (override: Partial<Profile> | undefined) => Promise<void>
}

function Tag({ isCustom }: { isCustom: boolean }) {
  if (!isCustom) return null
  return (
    <span className="ml-2 text-xs" style={{ color: 'var(--warm)' }}>
      自定义
    </span>
  )
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0" style={{ color: 'var(--sub)' }}>
        {label}
      </dt>
      <dd className="text-right" style={{ color: 'var(--ink)' }}>
        {value || '—'}
      </dd>
    </div>
  )
}

export default function ContactDetail({
  contact,
  globalProfile,
  onBack,
  onSaveOverride,
}: Props) {
  const [editing, setEditing] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)

  const effective = resolveProfile(globalProfile, contact.profileOverride)
  const hasOverride = Boolean(contact.profileOverride)

  if (analyzing) {
    return (
      <AnalyzeSheet contact={contact} profile={effective} onClose={() => setAnalyzing(false)} />
    )
  }

  if (editing) {
    return (
      <ProfileCard
        key="override-editor"
        title={`${contact.nickname} 这段关系里的我`}
        subtitle="只影响这一段关系，全局画像不动。"
        initial={effective}
        saveLabel="只改这一段"
        onSave={async (p) => {
          // 只存与全局不同的字段；一样就不存覆盖，之后改全局仍会跟着变。
          await onSaveOverride(diffProfile(globalProfile, p))
          setEditing(false)
        }}
        onCancel={() => setEditing(false)}
      />
    )
  }

  return (
    <section className="w-full max-w-sm space-y-3">
      <div
        className="rounded-2xl border px-6 py-6"
        style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium" style={{ color: 'var(--ink)' }}>
            {contact.nickname}
          </h2>
          <button
            type="button"
            onClick={onBack}
            className="-my-2 rounded-lg py-2 pl-3 text-xs"
            style={{ color: 'var(--sub)' }}
          >
            ← 返回
          </button>
        </div>

        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="shrink-0" style={{ color: 'var(--sub)' }}>
              TA 是谁
            </dt>
            <dd className="text-right" style={{ color: 'var(--ink)' }}>
              {contact.relation.value}
              <Tag isCustom={contact.relation.isCustom} />
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="shrink-0" style={{ color: 'var(--sub)' }}>
              想要怎么样
            </dt>
            <dd className="text-right" style={{ color: 'var(--sage)' }}>
              {contact.goal.value}
              <Tag isCustom={contact.goal.isCustom} />
            </dd>
          </div>
        </dl>
      </div>

      <div
        className="rounded-2xl border px-6 py-6"
        style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
            这段关系里的我
          </h3>
          <span className="text-xs" style={{ color: hasOverride ? 'var(--warm)' : 'var(--sub)' }}>
            {hasOverride ? '单独设过' : '用全局'}
          </span>
        </div>

        <dl className="mt-4 space-y-2 text-sm">
          <ProfileRow label="性别" value={effective.gender} />
          <ProfileRow label="性格" value={effective.personality} />
          <ProfileRow label="MBTI" value={effective.mbti} />
          <ProfileRow label="说话习惯" value={effective.habits.join('、')} />
          <ProfileRow label="雷区" value={effective.minefields.join('、')} />
        </dl>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex-1 rounded-xl border px-4 py-2.5 text-xs"
            style={{ borderColor: 'var(--line)', color: 'var(--ink)', background: 'transparent' }}
          >
            这段单独改
          </button>
          {hasOverride && (
            <button
              type="button"
              onClick={() => onSaveOverride(undefined)}
              className="flex-1 rounded-xl border px-4 py-2.5 text-xs"
              style={{ borderColor: 'var(--line)', color: 'var(--sub)', background: 'transparent' }}
            >
              恢复用全局
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setAnalyzing(true)}
        className="w-full rounded-xl px-4 py-3.5 text-sm font-medium"
        style={{ background: 'var(--accent)', color: '#fffdf9' }}
      >
        粘贴一段聊天，看看该怎么回
      </button>
    </section>
  )
}
