import { useState, type ReactNode } from 'react'
import {
  CUSTOM_MAX_LENGTH,
  GENDER_OPTIONS,
  HABIT_OPTIONS,
  MINEFIELD_OPTIONS,
  PERSONALITY_OPTIONS,
  isValidMbti,
  type Profile,
} from '../types'

interface Props {
  title: string
  subtitle?: string
  initial: Profile
  saveLabel: string
  onSave: (profile: Profile) => void
  onCancel: () => void
}

function Toggle({
  active,
  label,
  onClick,
  onRemove,
}: {
  active: boolean
  label: string
  onClick: () => void
  onRemove?: () => void
}) {
  return (
    <span className={`sketch-pill inline-flex items-center ${active ? 'is-on' : ''}`}>
      <button type="button" onClick={onClick} className="px-3 py-1.5 text-xs sm:px-4 sm:py-2.5 sm:text-sm">
        {label}
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="pr-2.5 text-xs leading-none sm:pr-3.5 sm:text-sm"
          style={{ color: 'var(--accent)' }}
          aria-label={`删除 ${label}`}
        >
          ×
        </button>
      )}
    </span>
  )
}

/**
 * 一组可多选的标签，允许自己加。
 * 自己加的标签会排在预置标签后面，可单独删掉。
 */
function MultiChips({
  options,
  selected,
  onChange,
}: {
  options: readonly string[]
  selected: string[]
  onChange: (next: string[]) => void
}) {
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')

  const custom = selected.filter((x) => !options.includes(x))

  function toggle(item: string) {
    onChange(
      selected.includes(item) ? selected.filter((x) => x !== item) : [...selected, item],
    )
  }

  function commit() {
    const v = text.trim().slice(0, CUSTOM_MAX_LENGTH)
    if (v && !selected.includes(v)) onChange([...selected, v])
    setText('')
    setAdding(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      {options.map((o) => (
        <Toggle key={o} label={o} active={selected.includes(o)} onClick={() => toggle(o)} />
      ))}

      {custom.map((c) => (
        <Toggle
          key={`custom-${c}`}
          label={c}
          active
          onClick={() => toggle(c)}
          onRemove={() => onChange(selected.filter((x) => x !== c))}
        />
      ))}

      {adding ? (
        <span className="inline-flex items-center gap-1.5">
          <input
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, CUSTOM_MAX_LENGTH))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                commit()
              }
              if (e.key === 'Escape') {
                setText('')
                setAdding(false)
              }
            }}
            placeholder="输入后回车"
            autoFocus
            className="sketch-input w-24 px-3 py-1.5 text-xs sm:w-32 sm:px-4 sm:py-2.5"
          />
          <button
            type="button"
            onClick={commit}
            className="sketch-btn px-3 py-1.5 text-xs sm:px-4 sm:py-2.5 sm:text-sm"
          >
            加
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="sketch-pill px-3 py-1.5 text-xs sm:px-4 sm:py-2.5 sm:text-sm"
        >
          ＋ 自定义
        </button>
      )}
    </div>
  )
}

/**
 * 一行字段：左边字段名，右边选项 / 输入框。
 * 不再给每个字段套白框 —— 整页平铺，靠这条网格对齐。
 */
function FieldRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[92px_1fr] items-start gap-2 sm:grid-cols-[160px_1fr] sm:gap-6">
      <span
        className="pt-1.5 text-xs leading-relaxed sm:pt-2 sm:text-sm"
        style={{ color: 'var(--sub)' }}
      >
        {label}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export default function ProfileCard({
  title,
  subtitle,
  initial,
  saveLabel,
  onSave,
  onCancel,
}: Props) {
  const [draft, setDraft] = useState<Profile>(initial)

  function set<K extends keyof Profile>(key: K, value: Profile[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }))
  }

  return (
    <section className="w-full">
      {/* 标题行：左对齐标题，同一行最右边是保存 */}
      <div className="flex items-baseline justify-between gap-3 sm:gap-4">
        <h1 className="text-xl sm:text-3xl" style={{ color: 'var(--ink)' }}>
          {title}
        </h1>
        <div className="flex shrink-0 items-baseline gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="text-xs sm:text-sm"
            style={{ color: 'var(--sub)' }}
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="text-sm sm:text-base"
            style={{ color: 'var(--accent)' }}
          >
            ✓ {saveLabel}
          </button>
        </div>
      </div>

      {subtitle && (
        <p className="mt-1.5 text-xs leading-relaxed sm:mt-2 sm:text-sm" style={{ color: 'var(--sub)' }}>
          {subtitle}
        </p>
      )}

      {/* 细的分隔线，占满内容区宽度 */}
      <div className="mt-3 sm:mt-4" style={{ borderTop: '1px solid var(--line)' }} />

      <div className="mt-5 space-y-4 sm:mt-8 sm:space-y-8">
        <FieldRow label="性别">
          <div className="flex flex-wrap gap-2">
            {GENDER_OPTIONS.map((g) => (
              <Toggle
                key={g}
                label={g}
                active={draft.gender === g}
                onClick={() => set('gender', draft.gender === g ? '' : g)}
              />
            ))}
          </div>
        </FieldRow>

        <FieldRow label="性格">
          <div className="flex flex-wrap gap-2">
            {PERSONALITY_OPTIONS.map((p) => (
              <Toggle
                key={p}
                label={p}
                active={draft.personality === p}
                onClick={() => set('personality', draft.personality === p ? '' : p)}
              />
            ))}
          </div>
        </FieldRow>

        <FieldRow
          label={
            <>
              MBTI <span style={{ color: 'var(--warm)' }}>（选填）</span>
            </>
          }
        >
          <input
            value={draft.mbti}
            onChange={(e) => {
              // 只收 4 个英文字母，其余字符直接吞掉。
              const next = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)
              set('mbti', next)
            }}
            placeholder="比如 INTP"
            autoComplete="off"
            autoCapitalize="characters"
            maxLength={4}
            className="sketch-input w-36 px-3 py-2 sm:w-48 sm:px-4 sm:py-3"
            style={isValidMbti(draft.mbti) ? undefined : { borderColor: 'var(--accent)' }}
          />
          {!isValidMbti(draft.mbti) && (
            <p className="mt-1.5 text-[11px] leading-relaxed" style={{ color: 'var(--accent)' }}>
              这不是有效的 MBTI。四个位置只能是 I/E · N/S · T/F · J/P。
            </p>
          )}
        </FieldRow>

        <FieldRow label="说话习惯（可多选）">
          <MultiChips
            options={HABIT_OPTIONS}
            selected={draft.habits}
            onChange={(next) => set('habits', next)}
          />
        </FieldRow>

        <FieldRow label="雷区（可多选）">
          <MultiChips
            options={MINEFIELD_OPTIONS}
            selected={draft.minefields}
            onChange={(next) => set('minefields', next)}
          />
        </FieldRow>
      </div>
    </section>
  )
}
