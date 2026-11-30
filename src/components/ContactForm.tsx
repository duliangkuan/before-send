import { useState, type FormEvent } from 'react'
import { makePreset, RELATION_GROUPS, type ChoiceValue, type ContactInput } from '../types'
import ChoiceField from './ChoiceField'

interface Props {
  /** 编辑已有卡片时传进来预填；不传就是新建。 */
  initial?: ContactInput
  /** 新建是「建一段关系」，编辑是「存下来」。 */
  submitLabel?: string
  onSubmit: (input: ContactInput) => void
  onCancel: () => void
}

const relationGroups = RELATION_GROUPS.map((g) => ({
  group: g.group,
  options: g.roles.map((r) => ({ value: r })),
}))

/**
 * 卡片只问两件事：叫TA什么、TA是谁。
 * 「这段关系你想怎么样」不在这里——那是每一次对话的目的，放在分析页选。
 */
export default function ContactForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [nickname, setNickname] = useState(initial?.nickname ?? '')
  const [relation, setRelation] = useState<ChoiceValue>(initial?.relation ?? makePreset('朋友'))

  const canSave = nickname.trim().length > 0 && relation.value.trim().length > 0

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSave) return
    onSubmit({
      nickname: nickname.trim(),
      relation: { value: relation.value.trim(), isCustom: relation.isCustom },
      // 老数据里的目的原样带回去，别因为这里不展示就丢了。
      goal: initial?.goal,
    })
  }

  const fieldStyle = {
    background: '#fff',
    borderColor: 'var(--line)',
    color: 'var(--ink)',
  } as const

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-sm rounded-2xl border px-6 py-6"
      style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
    >
      <h2 className="text-base font-medium" style={{ color: 'var(--ink)' }}>
        {initial ? '改这段关系' : '新建一段关系'}
      </h2>

      <label className="mt-5 block text-xs" style={{ color: 'var(--sub)' }}>
        对方称呼
      </label>
      <input
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        placeholder="比如：老板、妈、A"
        autoComplete="off"
        className="mt-1.5 w-full rounded-xl border px-4 py-3 text-sm outline-none"
        style={fieldStyle}
      />

      <div className="mt-4">
        <ChoiceField
          label="TA 是谁"
          groups={relationGroups}
          value={relation}
          onChange={setRelation}
          customPlaceholder="比如：前同事、房东"
        />
      </div>

      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-xl border px-4 py-3 text-sm"
          style={{ borderColor: 'var(--line)', color: 'var(--sub)', background: 'transparent' }}
        >
          取消
        </button>
        <button
          type="submit"
          disabled={!canSave}
          className="flex-1 rounded-xl px-4 py-3 text-sm font-medium disabled:opacity-40"
          style={{ background: 'var(--accent)', color: '#fffdf9' }}
        >
          {submitLabel ?? (initial ? '存下来' : '建好')}
        </button>
      </div>
    </form>
  )
}
