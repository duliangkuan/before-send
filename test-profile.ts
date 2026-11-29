// 验证「画像是否真的影响输出」。
// 同一段聊天，两套完全相反的画像，看结果差别大不大。
// 用法：npx tsx test-profile.ts
import 'dotenv/config'
import { buildSpeakSystemPrompt, buildChatPrompt } from './functions/_shared/prompt'
import type { AnalyzeRequest } from './functions/_shared/types'

const base = {
  chat: '[TA] 在开会，晚点说\n[TA] 你那个方案到底什么时候给我',
  contact: {
    nickname: '李总',
    relation: '上司',
    relationIsCustom: false,
    goal: '修复',
    goalIsCustom: false,
  },
}

const profileA = {
  gender: '男',
  mbti: 'INTJ',
  personality: '内向',
  habits: ['惜字如金'],
  minefields: ['讨厌被说教'],
}

const profileB = {
  gender: '女',
  mbti: 'ENFP',
  personality: '外向',
  habits: ['爱用表情', '爱开玩笑'],
  minefields: ['讨厌被敷衍'],
}

async function run(label: string, profile: typeof profileA) {
  const req = { ...base, profile } as AnalyzeRequest
  const res = await fetch('https://ark.cn-beijing.volces.com/api/v3/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.ARK_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.ARK_MODEL,
      messages: [
        { role: 'system', content: buildSpeakSystemPrompt(req) },
        { role: 'user', content: buildChatPrompt(req.chat) },
      ],
      temperature: 0.8,
      max_tokens: 1200,
    }),
  })

  console.log(`\n${'='.repeat(60)}`)
  console.log(label)
  console.log('='.repeat(60))

  if (!res.ok) {
    console.log('失败：', (await res.text()).slice(0, 300))
    return
  }

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  const text = data.choices?.[0]?.message?.content ?? ''
  console.log(text.slice(0, 1200))
}

await run(
  '画像A｜内向·INTJ·惜字如金·讨厌被说教\n' +
    '→ 期待：回复极短（≤15字附近）、无 emoji、不出现「你应该/建议你」',
  profileA,
)

await run(
  '画像B｜外向·ENFP·爱用表情·爱开玩笑·讨厌被敷衍\n' +
    '→ 期待：带 1–2 个 emoji、有调侃感、不用「好的/知道了」',
  profileB,
)
