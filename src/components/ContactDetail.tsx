import { useState } from 'react'
import { diffProfile, resolveProfile, type Contact, type ContactInput, type Profile } from '../types'
import ProfileCard from './ProfileCard'
import ContactForm from './ContactForm'
import AnalyzeSheet from './AnalyzeSheet'

interface Props {
  contact: Contact
  globalProfile: Profile
  onBack: () => void
  /** 右上角那个「聊天记录」：整页的历史记录，从这一段关系筛起。 */
  onOpenHistory: () => void
  onSaveOverride: (override: Partial<Profile> | undefined) => Promise<void>
  onUpdate: (input: ContactInput) => Promise<void>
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
  onOpenHistory,
  onSaveOverride,
  onUpdate,
}: Props) {
  const [editing, setEditing] = useState(false)
  const [editingCard, setEditingCard] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)

  const effective = resolveProfile(globalProfile, contact.profileOverride)
  const hasOverride = Boolean(contact.profileOverride)

  if (analyzing) {
    return (
      <AnalyzeSheet
        contact={contact}
        profile={effective}
        onClose={() => setAnalyzing(false)}
      />
    )
  }

  if (editingCard) {
    return (
      <ContactForm
        key="card-editor"
        initial={{
          nickname: contact.nickname,
          relation: contact.relation,
          theirGender: contact.theirGender,
          goal: contact.goal,
        }}
        submitLabel="存下来"
        onSubmit={async (input) => {
          await onUpdate(input)
          setEditingCard(false)
        }}
        onCancel={() => setEditingCard(false)}
      />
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
    <section className="w-full space-y-3 sm:space-y-4">
      <div className="sketch-box px-6 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="min-w-0 truncate text-lg" style={{ color: 'var(--ink)' }}>
            {contact.nickname}
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenHistory}
              className="sketch-btn px-3 py-1.5 text-xs"
            >
              聊天记录
            </button>
            <button
              type="button"
              onClick={() => setEditingCard(true)}
              className="sketch-btn px-3 py-1.5 text-xs"
            >
              编辑
            </button>
            <button type="button" onClick={onBack} className="sketch-btn px-3 py-1.5 text-xs">
              ← 返回
            </button>
          </div>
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
              TA 的性别
            </dt>
            <dd className="text-right" style={{ color: 'var(--ink)' }}>
              {contact.theirGender?.value || '—'}
            </dd>
          </div>
        </dl>
      </div>

      <div className="sketch-box px-6 py-6 sm:px-8 sm:py-8">
        <div className="flex items-center justify-between">
          <h3 className="text-sm" style={{ color: 'var(--ink)' }}>
            这段关系里的我
          </h3>
          <span className="text-xs" style={{ color: hasOverride ? 'var(--accent)' : 'var(--sub)' }}>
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
            className="sketch-btn flex-1 px-4 py-2.5 text-xs"
          >
            这段单独改
          </button>
          {hasOverride && (
            <button
              type="button"
              onClick={() => onSaveOverride(undefined)}
              className="sketch-btn flex-1 px-4 py-2.5 text-xs"
            >
              恢复用全局
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setAnalyzing(true)}
        className="sketch-btn sketch-btn-primary w-full px-4 py-3.5 text-sm"
      >
        粘贴一段聊天，看看该怎么回
      </button>
    </section>
  )
}
