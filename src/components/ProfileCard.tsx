import { useState } from 'react'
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

const boxStyle = {
  background: '#fff',
  borderColor: 'var(--line)',
} as const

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
    <span
      className="inline-flex items-center rounded-full border"
      style={{
        borderColor: active ? 'var(--accent)' : 'var(--line)',
        background: active ? '#fff1ec' : '#fff',
        color: active ? 'var(--accent)' : 'var(--sub)',
      }}
    >
      <button type="button" onClick={onClick} className="rounded-full px-3 py-1.5 text-xs">
        {label}
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="pr-2.5 text-xs leading-none"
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
    <div className="flex flex-wrap items-center gap-2">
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
        <span className="inline-flex items-center gap-1">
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
            className="w-24 rounded-full border px-3 py-1.5 text-xs outline-none"
            style={{ borderColor: 'var(--accent)', color: 'var(--ink)' }}
          />
          <button
            type="button"
            onClick={commit}
            className="rounded-full px-2 py-1.5 text-xs"
            style={{ color: 'var(--accent)' }}
          >
            加
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="rounded-full border border-dashed px-3 py-1.5 text-xs"
          style={{ borderColor: 'var(--line)', color: 'var(--sub)' }}
        >
          ＋ 自定义
        </button>
      )}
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
    <section
      className="w-full max-w-sm rounded-2xl border px-5 py-6"
      style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
    >
      <h2 className="text-base font-medium" style={{ color: 'var(--ink)' }}>
        {title}
      </h2>
      {subtitle && (
        <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--sub)' }}>
          {subtitle}
        </p>
      )}

      <div className="mt-4 space-y-3">
        <div className="rounded-xl border px-4 py-3" style={boxStyle}>
          <p className="text-xs" style={{ color: 'var(--sub)' }}>
            性别
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {GENDER_OPTIONS.map((g) => (
              <Toggle
                key={g}
                label={g}
                active={draft.gender === g}
                onClick={() => set('gender', draft.gender === g ? '' : g)}
              />
            ))}
          </div>
        </div>

        <div className="rounded-xl border px-4 py-3" style={boxStyle}>
          <p className="text-xs" style={{ color: 'var(--sub)' }}>
            性格
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PERSONALITY_OPTIONS.map((p) => (
              <Toggle
                key={p}
                label={p}
                active={draft.personality === p}
                onClick={() => set('personality', draft.personality === p ? '' : p)}
              />
            ))}
          </div>
        </div>

        <div className="rounded-xl border px-4 py-3" style={boxStyle}>
          <p className="text-xs" style={{ color: 'var(--sub)' }}>
            MBTI <span style={{ color: 'var(--warm)' }}>选填</span>
          </p>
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
            className="mt-2 w-full rounded-lg border px-3 py-2 outline-none"
            style={{
              borderColor: isValidMbti(draft.mbti) ? 'var(--line)' : 'var(--accent)',
              color: 'var(--ink)',
              background: '#fff',
            }}
          />
          {!isValidMbti(draft.mbti) && (
            <p className="mt-1.5 text-[11px]" style={{ color: 'var(--accent)' }}>
              这不是有效的 MBTI。四个位置只能是 I/E · N/S · T/F · J/P。
            </p>
          )}
        </div>

        <div className="rounded-xl border px-4 py-3" style={boxStyle}>
          <p className="text-xs" style={{ color: 'var(--sub)' }}>
            说话习惯（可多选）
          </p>
          <div className="mt-2">
            <MultiChips
              options={HABIT_OPTIONS}
              selected={draft.habits}
              onChange={(next) => set('habits', next)}
            />
          </div>
        </div>

        <div className="rounded-xl border px-4 py-3" style={boxStyle}>
          <p className="text-xs" style={{ color: 'var(--sub)' }}>
            雷区（可多选）
          </p>
          <div className="mt-2">
            <MultiChips
              options={MINEFIELD_OPTIONS}
              selected={draft.minefields}
              onChange={(next) => set('minefields', next)}
            />
          </div>
        </div>
      </div>

      <div className="mt-5 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-xl border px-4 py-3 text-sm"
          style={{ borderColor: 'var(--line)', color: 'var(--sub)', background: 'transparent' }}
        >
          取消
        </button>
        <button
          type="button"
          onClick={() => onSave(draft)}
          className="flex-1 rounded-xl px-4 py-3 text-sm font-medium"
          style={{ background: 'var(--accent)', color: '#fffdf9' }}
        >
          {saveLabel}
        </button>
      </div>
    </section>
  )
}
