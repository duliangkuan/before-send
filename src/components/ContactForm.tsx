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

/** 对方的性别：三个预置，再点一次就取消，所以可以不填。 */
const GENDER_CHOICES = ['男', '女', '未知'] as const

/**
 * 卡片只问两件事：叫TA什么、TA是谁。
 * 「这段关系你想怎么样」不在这里——那是每一次对话的目的，放在分析页选。
 */
export default function ContactForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [nickname, setNickname] = useState(initial?.nickname ?? '')
  const [relation, setRelation] = useState<ChoiceValue>(initial?.relation ?? makePreset('朋友'))
  const [theirGender, setTheirGender] = useState<ChoiceValue | undefined>(initial?.theirGender)

  const canSave = nickname.trim().length > 0 && relation.value.trim().length > 0

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSave) return
    onSubmit({
      nickname: nickname.trim(),
      relation: { value: relation.value.trim(), isCustom: relation.isCustom },
      theirGender,
      // 老数据里的目的原样带回去，别因为这里不展示就丢了。
      goal: initial?.goal,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="sketch-box mx-auto w-full max-w-sm px-6 py-6">
      <h2 className="text-lg" style={{ color: 'var(--ink)' }}>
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
        className="sketch-input mt-1.5 w-full px-4 py-3 text-sm"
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

      <div className="mt-4">
        <span className="block text-xs" style={{ color: 'var(--sub)' }}>
          TA 的性别
        </span>
        <div className="mt-2 flex flex-wrap gap-2">
          {GENDER_CHOICES.map((g) => {
            const on = theirGender?.value === g
            return (
              <button
                key={g}
                type="button"
                // 再点一次取消，这样「不填」就是常态而不是额外一项
                onClick={() => setTheirGender(on ? undefined : makePreset(g))}
                className={`sketch-pill px-3 py-1.5 text-xs ${on ? 'is-on' : ''}`}
              >
                {g}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-6 flex gap-3">
        <button type="button" onClick={onCancel} className="sketch-btn flex-1 px-4 py-3 text-sm">
          取消
        </button>
        <button
          type="submit"
          disabled={!canSave}
          className="sketch-btn sketch-btn-primary flex-1 px-4 py-3 text-sm disabled:opacity-40"
        >
          {submitLabel ?? (initial ? '存下来' : '建好')}
        </button>
      </div>
    </form>
  )
}
