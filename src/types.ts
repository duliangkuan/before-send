/** 关系类型：分组的具体角色。存的是具体角色，不是大类。 */
export const RELATION_GROUPS: { group: string; roles: string[] }[] = [
  { group: '职场', roles: ['上司', '同事', '下属', '客户', '面试官', '合作方'] },
  { group: '亲密', roles: ['伴侣', '暧昧对象', '前任'] },
  { group: '家庭', roles: ['父母', '兄弟姐妹', '长辈亲戚'] },
  { group: '朋友与社交', roles: ['朋友', '刚认识的人', '房东', '买家或卖家', '群聊'] },
]

/** 想要的结局：6 项，每项一句解释。 */
export const GOAL_OPTIONS: { value: string; hint: string }[] = [
  { value: '推进', hint: '想更进一步' },
  { value: '确认', hint: '想弄清对方什么态度' },
  { value: '修复', hint: '闹僵了，想缓和' },
  { value: '维持', hint: '就想稳住，别恶化' },
  { value: '收手', hint: '想体面地退出来' },
  { value: '看懂', hint: '不打算动，只想判断准' },
]

/** 自定义输入上限（超了截断）。 */
export const CUSTOM_MAX_LENGTH = 12

/** 一个可选值：可能是白名单里的，也可能是用户自己填的。 */
export interface ChoiceValue {
  value: string
  isCustom: boolean
}

export const PRESET_ROLES: string[] = RELATION_GROUPS.flatMap((g) => g.roles)
export const PRESET_GOALS: string[] = GOAL_OPTIONS.map((g) => g.value)

export function makePreset(value: string): ChoiceValue {
  return { value, isCustom: false }
}

/** 把任意字符串规整成 ChoiceValue：不在白名单里就算自定义。 */
export function normalizeChoice(raw: string, presets: string[]): ChoiceValue {
  return { value: raw, isCustom: !presets.includes(raw) }
}

/** 我的画像（全局一份）。 */
export interface Profile {
  gender: string
  mbti: string
  personality: string
  habits: string[]
  minefields: string[]
}

export interface ProfileRow extends Profile {
  id: number
}

export const GENDER_OPTIONS = ['男', '女'] as const
export const PERSONALITY_OPTIONS = ['内向', '外向', '根据场合'] as const
export const HABIT_OPTIONS = ['爱用表情', '惜字如金', '爱开玩笑', '习惯性道歉', '爱反问'] as const
export const MINEFIELD_OPTIONS = [
  '讨厌被说教',
  '讨厌冷处理',
  '讨厌被追问',
  '讨厌被敷衍',
  '讨厌被比较',
] as const

export const EMPTY_PROFILE: Profile = {
  gender: '',
  mbti: '',
  personality: '',
  habits: [],
  minefields: [],
}

/** 一段关系。 */
export interface ContactInput {
  nickname: string
  relation: ChoiceValue
  /** 对方的性别，可不填。只作展示用，暂不进模型输入。 */
  theirGender?: ChoiceValue
  /**
   * 卡片上不再保存「想要怎么样」——目的属于每一次对话，在分析页选。
   * 这个字段只为兼容老数据与 demo 种子保留：有值就当「上次用的目的」。
   */
  goal?: ChoiceValue
}

export interface Contact extends ContactInput {
  id: number
  createdAt: number
  updatedAt: number
  /** 这段关系里对画像的局部覆盖；缺省表示全用全局。 */
  profileOverride?: Partial<Profile>
  /** 演示模式预填的聊天记录。真实使用时不写这个字段。 */
  demoChat?: string
  /** 演示模式预置的分析结果：有它就直接展示，不调模型。 */
  demoResult?: import('./shared/analyze').AnalyzeResult
}

/**
 * 一条聊天消息。who 决定气泡在左还是在右，
 * 也决定交给模型时标的是 [我] 还是 [TA]。
 */
export interface ChatMessage {
  id: string
  who: 'me' | 'them'
  text: string
}

/**
 * 把粘贴进来的纯文本拆成消息列表。
 *
 * 微信复制出来的文本不带发言人，所以这里做两件事：
 * 1. 如果某行自己带了「我：」「TA：」这类中文前缀，按前缀判断，并把前缀切掉；
 * 2. 没带的，按「你一句我一句」交替猜，第一句默认是对方发的
 *    （用户点开这个功能，通常是因为对方刚说了什么）。
 *
 * 猜错不要紧 —— 界面上点一下就能改。
 */
export function parseChatText(raw: string): ChatMessage[] {
  const lines = raw
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)

  const messages: ChatMessage[] = []
  let lastWho: 'me' | 'them' = 'me'

  lines.forEach((line, index) => {
    let who: 'me' | 'them' | null = null
    let text = line

    const mePrefix = text.match(/^(我|me)\s*[：:]\s*/i)
    if (mePrefix) {
      who = 'me'
      text = text.slice(mePrefix[0].length)
    } else {
      const themPrefix = text.match(/^(他|她|对方|ta|them)\s*[：:]\s*/i)
      if (themPrefix) {
        who = 'them'
        text = text.slice(themPrefix[0].length)
      }
    }

    if (!who) {
      who = index === 0 ? 'them' : lastWho === 'them' ? 'me' : 'them'
    }
    lastWho = who

    const trimmed = text.trim()
    if (!trimmed) return
    messages.push({ id: `m-${index}-${trimmed.slice(0, 6)}`, who, text: trimmed })
  })

  return messages
}

/** 交给模型时的样子：每行以 [我] 或 [TA] 开头，模型不用再猜。 */
export function formatChatForModel(messages: ChatMessage[]): string {
  return messages
    .map((m) => `[${m.who === 'me' ? '我' : 'TA'}] ${m.text}`)
    .join('\n')
}

/** MBTI 四个位置各有固定取值：I/E · N/S · T/F · J/P。 */
export const MBTI_PATTERN = /^[EI][NS][TF][JP]$/

/** 空值算合法（选填）；填了就必须是 16 种之一。 */
export function isValidMbti(value: string): boolean {
  return value === '' || MBTI_PATTERN.test(value)
}

/** 全局画像 ⊕ 局部覆盖 = 这段关系里实际生效的画像。 */
export function resolveProfile(global: Profile, override?: Partial<Profile>): Profile {
  if (!override) return global
  return {
    gender: override.gender ?? global.gender,
    mbti: override.mbti ?? global.mbti,
    personality: override.personality ?? global.personality,
    habits: override.habits ?? global.habits,
    minefields: override.minefields ?? global.minefields,
  }
}

/**
 * 只留下与全局真正不同的字段。
 * 全都一样就返回 undefined —— 这样「什么都没改就保存」不会把全局值固化成覆盖，
 * 之后改全局仍然会跟着变。
 */
export function diffProfile(
  global: Profile,
  draft: Profile,
): Partial<Profile> | undefined {
  const out: Partial<Profile> = {}
  let changed = false

  if (draft.gender !== global.gender) {
    out.gender = draft.gender
    changed = true
  }
  if (draft.mbti !== global.mbti) {
    out.mbti = draft.mbti
    changed = true
  }
  if (draft.personality !== global.personality) {
    out.personality = draft.personality
    changed = true
  }
  if (draft.habits.join('\u0000') !== global.habits.join('\u0000')) {
    out.habits = draft.habits
    changed = true
  }
  if (draft.minefields.join('\u0000') !== global.minefields.join('\u0000')) {
    out.minefields = draft.minefields
    changed = true
  }

  return changed ? out : undefined
}
