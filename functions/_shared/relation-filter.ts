/**
 * 按「我和对方是什么关系」筛知乎结果。
 *
 * 起因：关系是「朋友」，知乎返回的却是「男朋友不主动怎么办」这类恋人贴。
 * 检索词里带了「朋友」也不管用 —— 知乎的语料里，情绪类问题绝大多数是恋爱向的，
 * 关键词一进搜索就把结果拖过去了。所以在结果侧再兜一道：
 * 关系不对的，宁可少给，也不给错。
 */

export type RelationFamily = 'work' | 'intimate' | 'family' | 'friend' | 'other'

const WORK_ROLES = ['上司', '同事', '下属', '客户', '面试官', '合作方']
const INTIMATE_ROLES = ['伴侣', '暧昧对象', '前任']
const FAMILY_ROLES = ['父母', '兄弟姐妹', '长辈亲戚']
const FRIEND_ROLES = ['朋友', '刚认识的人', '群聊']

/** 每一族：命中 allow 加分、命中 deny 减分；既没 allow 又中了 deny 的，直接不要。 */
const PROFILES: Record<RelationFamily, { allow: string[]; deny: string[] }> = {
  work: {
    allow: ['老板', '领导', '上司', '主管', '同事', '下属', '客户', '面试', '职场', '公司', '上班', '工作', '汇报', '加班', '乙方', '甲方'],
    deny: ['男朋友', '女朋友', '男友', '女友', '老公', '老婆', '对象', '恋人', '情侣', '暧昧', '表白', '相亲', '分手', '恋爱', '追我', '喜欢我', '约会', '女孩', '男孩', '女生', '男生', '异性', '追求', '心动', '暗恋'],
  },
  intimate: {
    // 恋爱关系本来就是这类内容的主场，只加分不拦。
    allow: ['男朋友', '女朋友', '男友', '女友', '老公', '老婆', '对象', '恋人', '情侣', '暧昧', '表白', '分手', '前任', '恋爱', '结婚', '约会'],
    deny: [],
  },
  family: {
    // 家庭语境里「对象」「催婚」很常见，不拦，只加分。
    allow: ['妈', '爸', '父母', '家里', '家人', '亲戚', '姐', '哥', '弟', '妹', '长辈', '婆婆', '岳父', '丈母娘', '养老', '回家'],
    deny: [],
  },
  friend: {
    allow: ['朋友', '好友', '闺蜜', '兄弟', '同学', '室友', '发小', '舍友'],
    deny: ['男朋友', '女朋友', '男友', '女友', '老公', '老婆', '恋人', '情侣', '暧昧', '表白', '相亲', '分手', '恋爱', '追我', '喜欢我', '约会', '女孩', '男孩', '女生', '男生', '异性', '追求', '心动', '暗恋'],
  },
  other: {
    allow: [],
    deny: [],
  },
}

export function relationFamily(relation: string): RelationFamily {
  const r = (relation || '').trim()
  if (WORK_ROLES.includes(r)) return 'work'
  if (INTIMATE_ROLES.includes(r)) return 'intimate'
  if (FAMILY_ROLES.includes(r)) return 'family'
  if (FRIEND_ROLES.includes(r)) return 'friend'
  return 'other'
}

/**
 * 「这段关系你想怎么样」—— 只用来加权排序，不用来丢弃。
 *
 * 知乎标题很少直接写「我想修复」，硬筛会误杀大量合用的帖子；
 * 而关系错（朋友推恋人贴）是硬错，必须丢。所以两层职责分开。
 */
const GOAL_HINTS: Record<string, string[]> = {
  修复: ['和好', '缓和', '道歉', '冷战', '闹僵', '尴尬', '修复', '翻脸', '隔阂'],
  确认: ['到底', '态度', '什么意思', '怎么判断', '是不是', '试探'],
  推进: ['主动', '更进一步', '约', '表白', '升温', '拉近'],
  维持: ['保持', '稳住', '距离', '维持', '不尴尬', '分寸'],
  收手: ['退出', '放下', '体面', '淡出', '不再联系', '抽身', '结束'],
  看懂: ['心理', '潜台词', '原因', '分析', '什么意思', '为什么'],
}

function goalHintsOf(goal: string): string[] {
  return GOAL_HINTS[(goal || '').trim()] ?? []
}

export interface RelationFilterable {
  title: string
  excerpt?: string
}

/**
 * @returns kept 按「关系相关度 + 意图相关度」排好序；dropped 是被关系拦掉的条数。
 * @param goal 「这段关系你想怎么样」，只影响排序，不影响去留。
 */
export function filterHitsByRelation<T extends RelationFilterable>(
  hits: T[],
  relation: string,
  goal = '',
): { hits: T[]; dropped: number; family: RelationFamily } {
  const family = relationFamily(relation)
  const profile = PROFILES[family]
  const hints = goalHintsOf(goal)
  if (family === 'other' || hits.length === 0) {
    return { hits, dropped: 0, family }
  }

  const scored = hits.map((h) => {
    // 先把「男朋友/女朋友」这类词从文本里抹掉，再找关系词。
    // 否则「朋友」是「男朋友」的子串，恋人贴会被当成命中朋友关系，白筛。
    let text = `${h.title} ${h.excerpt ?? ''}`
    const denyHits = profile.deny.filter((w) => text.includes(w)).length
    for (const w of profile.deny) text = text.split(w).join(' ')

    const allowHits = profile.allow.filter((w) => text.includes(w)).length
    const goalHits = hints.filter((w) => text.includes(w)).length

    // 关系分决定丢不丢；意图分只排在后面加，不参与丢弃。
    const relationScore = allowHits * 2 - denyHits * 3
    return {
      h,
      allowHits,
      denyHits,
      goalHits,
      score: relationScore + goalHits,
      drop: relationScore < 0,
    }
  })

  const kept = scored.filter((s) => !s.drop)
  kept.sort((a, b) => b.score - a.score)

  return {
    hits: kept.map((s) => s.h),
    dropped: scored.length - kept.length,
    family,
  }
}
