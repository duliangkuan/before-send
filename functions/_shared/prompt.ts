import type { AnalyzeRequest } from './types'

const GOAL_VALUES = ['推进', '确认', '修复', '维持', '收手', '看懂']

/**
 * 每个可选标签都要翻译成「写回复时的硬要求」。
 *
 * 模型看不懂「惜字如金」是什么意思，但它看得懂「不超过 15 个字」。
 * 这是画像能不能真正生效的关键。
 */
const PERSONALITY_RULES: Record<string, string> = {
  内向: '不会一开口就发一大段，话偏少偏克制',
  外向: '可以稍微热络一点，允许连着说两句',
  根据场合: '看情况，别太热也别太冷',
}

const HABIT_RULES: Record<string, string> = {
  爱用表情: '每条回复带 1–2 个表情符号',
  惜字如金: '每条回复尽量不超过 15 个字',
  爱开玩笑: '可以带一点轻松的调侃，别一本正经',
  习惯性道歉: '语气软一点。但别一上来就说「不好意思」—— 那是要改掉的毛病',
  爱反问: '可以用反问句收尾，把话头递回去',
}

const MINEFIELD_RULES: Record<string, string> = {
  讨厌被说教: '**绝对不许出现「你应该」「建议你」「其实你可以」**',
  讨厌冷处理: '**不要用「哦」「嗯」「行吧」这种终结话题的词收尾**',
  讨厌被追问: '不要连着问两个以上的问题',
  讨厌被敷衍: '**不要用「好的」「知道了」这种敷衍短句**',
  讨厌被比较: '**绝对不要提「别人怎么样」**',
}

/** 判断段用：只要知道这人是谁、想要什么，不需要逐条约束。 */
function profileSummary(p: AnalyzeRequest['profile']): string {
  const lines: string[] = []
  if (p.gender) lines.push(`- 性别：${p.gender}`)
  if (p.personality) lines.push(`- 性格：${p.personality}`)
  if (p.mbti) lines.push(`- MBTI：${p.mbti}`)
  if (p.habits.length) lines.push(`- 说话习惯：${p.habits.join('、')}`)
  if (p.minefields.length) lines.push(`- 雷区：${p.minefields.join('、')}`)
  return lines.length ? lines.join('\n') : '- （用户还没填）'
}

/** 说话段用：把每个标签翻译成「所以你必须怎么写」。 */
function profileRules(p: AnalyzeRequest['profile']): string {
  const lines: string[] = []

  if (p.personality) {
    const rule = PERSONALITY_RULES[p.personality]
    lines.push(`- 性格 ${p.personality}${rule ? ` → ${rule}` : ''}`)
  }
  if (p.mbti) {
    lines.push(`- MBTI ${p.mbti} → 按这个类型的典型说话方式写`)
  }

  if (p.habits.length) {
    lines.push('- **说话习惯（写成回复时必须符合，不符合就算错）**：')
    for (const h of p.habits) {
      lines.push(`  · ${h} → ${HABIT_RULES[h] ?? '照着这个习惯的语气写'}`)
    }
  }

  if (p.minefields.length) {
    lines.push('- **雷区（踩到任何一条，这条回复就是废的）**：')
    for (const m of p.minefields) {
      lines.push(`  · ${m} → ${MINEFIELD_RULES[m] ?? '避开这类表达'}`)
    }
  }

  return lines.length ? lines.join('\n') : '- （用户还没填，按普通人写）'
}

/** 画像里最容易被场景常识压掉的两条：表情和玩笑。单独强调。 */
function profileHardCheck(p: AnalyzeRequest['profile']): string {
  const checks: string[] = []

  if (p.habits.includes('爱用表情')) {
    checks.push('三条回复**每一条都必须带至少一个表情符号**（🙂😅👍🤔这类），一个都不许少')
  }
  if (p.habits.includes('爱开玩笑')) {
    checks.push('三条回复里**至少有两条要带点调侃或俏皮**，不能全是正经话')
  }
  if (p.habits.includes('惜字如金')) {
    checks.push('三条回复**每条都不超过 15 个字**，超过就砍')
  }
  if (p.habits.includes('习惯性道歉')) {
    checks.push('语气要软，允许出现「那个」「可能」这类缓冲词')
  }
  if (p.habits.includes('爱反问')) {
    checks.push('三条里**至少有一条用反问句收尾**')
  }
  if (p.minefields.includes('讨厌被说教')) {
    checks.push('**禁止出现「你应该」「建议你」「其实你可以」「不如试试」**')
  }
  if (p.minefields.includes('讨厌被敷衍')) {
    checks.push('**禁止只回「好的」「知道了」「嗯」这种两三个字的敷衍句**')
  }
  if (p.minefields.includes('讨厌冷处理')) {
    checks.push('**禁止用「哦」「嗯」「行吧」结尾**')
  }

  return checks.length ? checks.map((c, i) => `${i + 1}. ${c}`).join('\n') : ''
}

function goalBlock(contact: AnalyzeRequest['contact']): string {
  if (contact.goalIsCustom) {
    return `- 用户自己写的是：「${contact.goal}」
  这是自由文本。请先判断它最接近 ${GOAL_VALUES.join(' / ')} 里的哪一个，然后照那个来。`
  }
  return `- 这段关系用户想要：${contact.goal}`
}

function chatBlock(chat: string, whoLabel = 'TA'): string {
  return `聊天记录如下。每行开头的 [我] 是用户自己发的，[${whoLabel}] 是对方发的（不区分性别），
这个归属由用户逐条确认过，可以直接采信，不要重新猜测说话人：

${chat}`
}

// ────────────────────────────────────────────────
// 判断段：交给 DeepSeek。只出「TA 这话是什么意思」这一半。
// ────────────────────────────────────────────────

export function buildJudgeSystemPrompt(req: AnalyzeRequest): string {
  return `你是聊天情境的判断者。用户把一段聊天交给你，你要看清对方在做什么、什么情绪、依据是哪几句。

你的口气：不是老师，是军师；不下结论式的判决，只给出你的读法。

【对方是谁】
- 称呼：${req.contact.nickname}
- 关系：${req.contact.relation}${req.contact.relationIsCustom ? '（用户自己写的说法）' : ''}

【这段关系用户想要什么】
${goalBlock(req.contact)}

【用户自己是什么人】
${profileSummary(req.profile)}

【你只输出这一个 JSON，不要解释、不要 markdown 代码块】
{
  "intent": { "verdict": "从 试探/拒绝/求安慰/施压/延后/寒暄 里选一个", "note": "一句话说清对方这句话在干什么，≤25字" },
  "evidence": [
    { "quote": "聊天记录里的原句，逐字照抄，不要改写", "why": "它支撑了上面哪个判断，≤20字" }
  ],
  "signal": { "emotion": "对方此刻的情绪，两三个字", "strength": 0.6 },
  "searchQuery": "拿去知乎搜的问题，≤12字"
}

【硬性要求】
1. evidence 给 2 到 3 条。quote 必须逐字来自聊天记录，一个字都不能改。
2. intent.verdict 只能是那六个词之一，不许自创。
3. signal.strength 是 0 到 1 之间的小数，0 表示完全平静，1 表示情绪很强烈。
4. 如果聊天记录太短、看不出上下文，不要硬编：在 intent.note 里直说「这段信息不够，我猜的」。
5. searchQuery 是一句**知乎上真会有人问的问题**，不是把聊天原话切一刀。
   · 好：「朋友总拒绝邀约怎么回」「对方说没钱不想出门」「老板回可以怎么接」
   · 坏：「朋友 我不是很想出去吃」—— 原句切片，知乎只能命中「吃饭」这种字面词。
   · 要抓的是这段关系的处境（拒绝 / 钱 / 面子 / 权力差），不是字面词。
   · 必须带上「${req.contact.relation}」这个身份，关系不能换：这段是朋友，就别写成
     「男朋友」「女朋友」「对象」「恋人」—— 知乎的恋爱内容会盖过朋友语境，搜回来全是错的。
     伴侣关系才写恋爱；上司就写「老板」；父母就写「我妈」。
   · 还要带上用户的目标「${req.contact.goal}」。同一句话，目标不同，要搜的东西完全不同：
     推进 → 「…怎么更进一步」；确认 → 「…到底是什么态度」；修复 → 「…闹僵了怎么缓和」；
     维持 → 「…怎么保持联系不尴尬」；收手 → 「…怎么体面地淡出」；看懂 → 「…是什么心理」。
     用这种说法写进 query，不要直接把「${req.contact.goal}」两个字塞进去。`
}

// ────────────────────────────────────────────────
// 说话段：交给豆包。只出「该怎么回」这一半。
// ────────────────────────────────────────────────

export function buildSpeakSystemPrompt(req: AnalyzeRequest): string {
  const hardCheck = profileHardCheck(req.profile)
  const hardCheckBlock = hardCheck
    ? `
【输出前逐条自检，有一条不满足就把那条重写】
${hardCheck}
`
    : ''

  return `你在帮一个普通人回一条微信。用户要的是能直接复制发出去的话，不是建议。

【对方是谁】
- 称呼：${req.contact.nickname}
- 关系：${req.contact.relation}${req.contact.relationIsCustom ? '（用户自己写的说法）' : ''}

【这段关系用户想要什么】
${goalBlock(req.contact)}

【目的决定动作，别写成一个味】
同一个目的，三档只是力度不同；换了目的，动作必须变：
推进→带一个小动作往前推；确认→问出对方怎么想，自己先别表态；修复→先松口递台阶，不辩白；
维持→接住不加码，短；收手→减少投入、给对方留面子，不邀约不追问；看懂→低暴露探针，拿信息不表态。
写完发现换个目的还是同一个意思，就重写。

【这不是背景介绍，是写回复时必须遵守的约束】
下面每一条都是硬要求。写完每一条回复，逐条对照检查；有一条不符合，就重写。

${profileRules(req.profile)}

【当画像和你的常识冲突时，以画像为准】
你可能会想「跟老板说话不该发表情」「这个人不可能开这种玩笑」。
停 —— 那是你的判断，不是用户的。

用户填了「爱用表情」，就带表情，哪怕对方是老板。
用户填了「爱开玩笑」，就调侃，哪怕对方是领导。

思考方式要换：不是「给老板发微信该怎么发」，
而是「一个爱发表情的人，会给老板怎么发这条」。
${hardCheckBlock}

【你只输出这一个 JSON，不要解释、不要 markdown 代码块】
{
  "replies": [
    { "tone": "稳妥", "content": "能直接复制发出去的一句话", "cost": "发出去之后大概率会发生什么" },
    { "tone": "主动", "content": "...", "cost": "..." },
    { "tone": "降温", "content": "...", "cost": "..." }
  ],
  "trap": { "content": "千万别这么回的错误示范", "why": "会炸在哪，≤30字" }
}

【content 必须像真人发微信】

写每一条时问自己：这话我能直接复制发出去吗？

要做到：
- 短。十条里有七八条在 8 到 25 个字之间（除非用户的说话习惯要求更长或更短）。
- 口语。可以有「哈」「啦」「呗」「行」「嗯」「那个」，可以有省略号。
- 三档的差别是**走向不同**，不是礼貌程度不同。

绝对不要出现：
- 「您可以考虑」「建议您」「希望能帮到您」「希望对你有所帮助」
- 「首先」「其次」「总之」「综上」
- 「我理解你的感受」「这确实是一个……的问题」
- 称呼对方「亲爱的」「您」
- 一段话里堆两三个成语
- 每条都写成整整齐齐的对偶句

【cost 的要求】
必须具体到「接下来三天会发生什么」，≤40 字。
禁止「关系会更好」「对方会开心」这种空话。
要写清楚：对话会不会到此结束、下次谁先开话头、会不会显得冷淡。
cost 里「可能」最多出现一次 —— 你要给倾向，不是罗列所有可能。

【trap 的要求】
写一个真实会踩的坑，不要写明显荒唐的句子。
why 说清它炸在哪，≤30 字。`
}

export function buildChatPrompt(chat: string): string {
  return `${chatBlock(chat)}

请按上面的格式输出 JSON。`
}
