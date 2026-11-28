import { useState, type FormEvent } from 'react'
import {
  GOAL_OPTIONS,
  makePreset,
  RELATION_GROUPS,
  type ChoiceValue,
  type ContactInput,
} from '../types'
import ChoiceField from './ChoiceField'

interface Props {
  onSubmit: (input: ContactInput) => void
  onCancel: () => void
}

const relationGroups = RELATION_GROUPS.map((g) => ({
  group: g.group,
  options: g.roles.map((r) => ({ value: r })),
}))

const goalGroups = [
  {
    group: '这段关系你想怎么样',
    options: GOAL_OPTIONS.map((g) => ({ value: g.value, hint: g.hint })),
  },
]

export default function ContactForm({ onSubmit, onCancel }: Props) {
  const [nickname, setNickname] = useState('')
  const [relation, setRelation] = useState<ChoiceValue>(makePreset('上司'))
  const [goal, setGoal] = useState<ChoiceValue>(makePreset('修复'))

  const canSave =
    nickname.trim().length > 0 &&
    relation.value.trim().length > 0 &&
    goal.value.trim().length > 0

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSave) return
    onSubmit({
      nickname: nickname.trim(),
      relation: { value: relation.value.trim(), isCustom: relation.isCustom },
      goal: { value: goal.value.trim(), isCustom: goal.isCustom },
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
        新建一段关系
      </h2>

      <label className="mt-5 block text-xs" style={{ color: 'var(--sub)' }}>
        对方称呼
      </label>
      <input
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        placeholder="比如：老板、妈、A"
        autoComplete="off"
        className="mt-2 w-full rounded-xl border px-4 py-3 outline-none"
        style={fieldStyle}
        autoFocus
      />

      <div className="mt-4">
        <ChoiceField
          label="TA 是谁"
          groups={relationGroups}
          value={relation}
          onChange={setRelation}
          customPlaceholder="比如：带我的师傅"
        />
      </div>

      <div className="mt-4">
        <ChoiceField
          label="这段关系你想怎么样"
          groups={goalGroups}
          value={goal}
          onChange={setGoal}
          customPlaceholder="比如：回到以前那样"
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
          保存
        </button>
      </div>
    </form>
  )
}
