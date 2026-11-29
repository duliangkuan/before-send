// 验证豆包（火山方舟）能不能调通，以及能不能稳定输出 JSON。
// 用法：node test-doubao.mjs
// 需要在 .env 里配置：
//   ARK_API_KEY=你的key
//   ARK_MODEL=doubao-seed-character-260628   （或你的接入点 id，ep-xxxxx）
import 'dotenv/config'

const KEY = process.env.ARK_API_KEY
const MODEL = process.env.ARK_MODEL
const BASE = 'https://ark.cn-beijing.volces.com/api/v3'

if (!KEY) {
  console.error('✗ .env 里没有 ARK_API_KEY')
  process.exit(1)
}
if (!MODEL) {
  console.error('✗ .env 里没有 ARK_MODEL（填模型名或接入点 id，如 doubao-seed-character-260628）')
  process.exit(1)
}

console.log('模型：', MODEL)
console.log('')

async function call(messages, label, extra = {}) {
  const t0 = Date.now()
  try {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        max_tokens: 800,
        ...extra,
      }),
    })
    const ms = Date.now() - t0
    const body = await res.text()
    console.log(`=== ${label} ===`)
    console.log(`HTTP ${res.status} · ${ms}ms`)
    if (!res.ok) {
      console.log('失败：', body.slice(0, 600))
      return null
    }
    const j = JSON.parse(body)
    const text = j?.choices?.[0]?.message?.content ?? ''
    console.log('--- 返回内容 ---')
    console.log(text)
    console.log('--- 结束 ---')
    console.log('')
    return text
  } catch (err) {
    console.log(`=== ${label} ===`)
    console.log('网络错误：', err?.message ?? err)
    return null
  }
}

// ── 测试 1：纯文本，确认 key 和模型名可用 ──
await call([{ role: 'user', content: '只回三个字：收到了' }], '1) 连通性')

// ── 测试 2：真实场景 —— 要求输出 JSON，看肯不肯照做 ──
const chat = `聊天记录（[我] 是我发的，[他] 是对方发的）：
[他] 在开会，晚点说
[他] 你那个方案到底什么时候给我`

const sys = `你在帮一个普通人回复一条微信消息。

要求：
- 给三条不同语气的回复，分别叫「稳妥」「主动」「降温」
- 每条回复要像真人发微信那样：短、口语、可以有语气词
- 绝对不要写「您可以考虑」「建议您」这类书面语
- 不要解释你的思路，只输出 JSON

输出格式（只输出这一个 JSON，不要 markdown 代码块）：
{"replies":[{"tone":"稳妥","content":"..."},{"tone":"主动","content":"..."},{"tone":"降温","content":"..."}]}`

const text = await call(
  [
    { role: 'system', content: sys },
    { role: 'user', content: chat },
  ],
  '2) 三条回复（要求 JSON）',
)

// ── 检查它到底给了什么 ──
if (text) {
  let clean = text.trim()
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fenced) clean = fenced[1].trim()
  const s = clean.indexOf('{')
  const e = clean.lastIndexOf('}')
  if (s >= 0 && e > s) clean = clean.slice(s, e + 1)

  console.log('=== 判定 ===')
  try {
    const parsed = JSON.parse(clean)
    if (Array.isArray(parsed.replies) && parsed.replies.length > 0) {
      console.log('✓ JSON 解析成功，拿到', parsed.replies.length, '条回复：')
      for (const r of parsed.replies) {
        console.log(`  [${r.tone}] ${r.content}`)
      }
    } else {
      console.log('⚠ JSON 能解析，但没有 replies 数组')
    }
  } catch {
    console.log('✗ 输出不是合法 JSON —— 混用方案需要加更强的格式约束')
  }
}
