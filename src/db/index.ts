import Dexie, { type Table } from 'dexie'
import {
  normalizeChoice,
  PRESET_GOALS,
  PRESET_ROLES,
  type Contact,
  type ContactInput,
  type Profile,
  type ProfileRow,
} from '../types'

/** 插入联系人的形状：没有 id，但可以带局部画像覆盖和演示对话。 */
export type NewContact = ContactInput & {
  createdAt: number
  updatedAt: number
  profileOverride?: Partial<Profile>
  demoChat?: string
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
  }
}

export const db = new BeforeSendDB()

export const PROFILE_ID = 1
