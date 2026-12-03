import Dexie, { type Table } from 'dexie'
import {
  normalizeChoice,
  PRESET_GOALS,
  PRESET_ROLES,
  type ChatMessage,
  type Contact,
  type ContactInput,
  type Profile,
  type ProfileRow,
} from '../types'
import type { AnalyzeResult } from '../shared/analyze'

/** 插入联系人的形状：没有 id，但可以带局部画像覆盖和演示对话。 */
export type NewContact = ContactInput & {
  createdAt: number
  updatedAt: number
  profileOverride?: Partial<Profile>
  demoChat?: string
  /** 演示模式预置的分析结果。 */
  demoResult?: import('../shared/analyze').AnalyzeResult
}

/**
 * 一次分析的留痕。
 *
 * 存快照而不是引用：提示词、关系名、目的都会变，改完之后旧记录不能被改写，
 * 所以这里把「当时用的关系/目的」和「当时出的结果」整份存下来。
 */
export interface AnalysisRecord {
  id?: number
  contactId: number
  createdAt: number
  /** 这次分析用的目的（六个里的一个或自定义）。 */
  goal: string
  /** 当时的称呼与关系，关系被改过也说得清那次按什么算的。 */
  nickname: string
  relation: string
  /** 聊天原文的气泡序列，用来在历史里还原成聊天记录的样子。 */
  messages: ChatMessage[]
  result: AnalyzeResult
}

/**
 * 所有数据只存在这台设备的浏览器里（IndexedDB）。
 * 服务器不收、不存、不转发业务数据。
 */
class BeforeSendDB extends Dexie {
  // 必须是 declare：写成 `contacts!: Table<...>` 会在 ES2022 下生成真实 class field
  // （值为 undefined），把 Dexie 构造函数里动态挂上的表覆盖掉。
  declare contacts: Table<Contact, number, NewContact>
  declare profile: Table<ProfileRow, number>
  declare analyses: Table<AnalysisRecord, number>

  constructor() {
    super('before-send')

    this.version(1).stores({
      contacts: '++id, nickname, relation, goal, createdAt',
    })

    // v2：relation / goal 从字符串升级为 { value, isCustom }；新增 profile 表。
    this.version(2)
      .stores({
        contacts: '++id, nickname, createdAt',
        profile: 'id',
      })
      .upgrade((tx) =>
        tx
          .table('contacts')
          .toCollection()
          .modify((row: Record<string, unknown>) => {
            if (typeof row.relation === 'string') {
              row.relation = normalizeChoice(row.relation, PRESET_ROLES)
            }
            if (typeof row.goal === 'string') {
              row.goal = normalizeChoice(row.goal, PRESET_GOALS)
            }
          }),
      )

    // v3：每次分析留一条记录（历史）。不影响已有两张表。
    this.version(3).stores({
      contacts: '++id, nickname, createdAt',
      profile: 'id',
      analyses: '++id, contactId, createdAt',
    })
  }
}

export const db = new BeforeSendDB()

export const PROFILE_ID = 1
