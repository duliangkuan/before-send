import { CUSTOM_MAX_LENGTH, type ChoiceValue } from '../types'

export interface SelectOption {
  value: string
  hint?: string
}

export interface SelectGroup {
  group: string
  options: SelectOption[]
}

interface Props {
  label: string
  groups: SelectGroup[]
  value: ChoiceValue
  onChange: (next: ChoiceValue) => void
  customPlaceholder?: string
}

const OTHER = '__other__'

export default function ChoiceField({
  label,
  groups,
  value,
  onChange,
  customPlaceholder = '写下你自己的说法',
}: Props) {
  const allPreset = groups.flatMap((g) => g.options.map((o) => o.value))
  const isOther = value.isCustom || !allPreset.includes(value.value)

  function handleSelect(raw: string) {
    if (raw === OTHER) {
      onChange({ value: '', isCustom: true })
      return
    }
    onChange({ value: raw, isCustom: false })
  }

  function handleCustom(text: string) {
    onChange({ value: text.slice(0, CUSTOM_MAX_LENGTH), isCustom: true })
  }

  const fieldStyle = {
    background: '#fff',
    borderColor: 'var(--line)',
    color: 'var(--ink)',
  } as const

  return (
    <div>
      <label className="block text-xs" style={{ color: 'var(--sub)' }}>
        {label}
      </label>

      <select
        value={isOther ? OTHER : value.value}
        onChange={(e) => handleSelect(e.target.value)}
        className="mt-2 w-full rounded-xl border px-4 py-3 outline-none"
        style={fieldStyle}
      >
        {groups.map((g) => (
          <optgroup key={g.group} label={g.group}>
            {g.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.hint ? `${o.value} — ${o.hint}` : o.value}
              </option>
            ))}
          </optgroup>
        ))}
        <option value={OTHER}>其他（自己写）…</option>
      </select>

      {isOther && (
        <>
          <input
            value={value.value}
            onChange={(e) => handleCustom(e.target.value)}
            placeholder={customPlaceholder}
            maxLength={CUSTOM_MAX_LENGTH}
            autoComplete="off"
            className="mt-2 w-full rounded-xl border px-4 py-3 outline-none"
            style={fieldStyle}
          />
          <p className="mt-1 text-xs" style={{ color: 'var(--sub)' }}>
            最多 {CUSTOM_MAX_LENGTH} 个字。写你自己的说法，它会原样交给 AI 去理解。
          </p>
        </>
      )}
    </div>
  )
}
