// 验证 DeepSeek 视觉能力的两步测试。
// 用法：
//   node test-vision.mjs                        → 只测模型名和连通性
//   node test-vision.mjs D:\路径\截图.png        → 再测真实截图识别
import fs from 'node:fs'
import 'dotenv/config'

const KEY = process.env.DEEPSEEK_API_KEY
if (!KEY) {
  console.error('✗ .env 里没有 DEEPSEEK_API_KEY')
  process.exit(1)
}

const imgPath = process.argv[2]

async function call(model, content, label) {
  const t0 = Date.now()
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${KEY}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content }],
        max_tokens: 400,
      }),
    })
    const ms = Date.now() - t0
    const body = await res.text()
    console.log(`\n=== ${label} ===`)
    console.log(`HTTP ${res.status} · ${ms}ms`)
    if (res.ok) {
      try {
        const j = JSON.parse(body)
        const text = j?.choices?.[0]?.message?.content ?? '(无内容)'
        console.log('模型回答：')
        console.log(text.slice(0, 1200))
      } catch {
        console.log(body.slice(0, 600))
      }
    } else {
      console.log('失败响应：')
      console.log(body.slice(0, 600))
    }
    return res.ok
  } catch (err) {
    console.log(`\n=== ${label} ===`)
    console.log('网络错误：', err?.message ?? err)
    return false
  }
}

// ── 第 1 步：模型名能不能用 ──
const ok1 = await call('deepseek-flash', '只回两个字：你好', '1) deepseek-flash 纯文本')

// ── 第 2 步：能不能看图 ──
let b64
let mime
if (imgPath && fs.existsSync(imgPath)) {
  const buf = fs.readFileSync(imgPath)
  mime = imgPath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'
  b64 = buf.toString('base64')
  console.log(`\n（使用你给的图片：${imgPath}，${Math.round(buf.length / 1024)} KB）`)
} else {
  // 1×1 像素的 PNG，只验证「带图请求能不能过」
  b64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  mime = 'image/png'
  console.log('\n（没给图片路径，用 1×1 像素图验证带图请求能不能通过）')
}

const ok2 = await call(
  'deepseek-flash',
  [
    {
      type: 'text',
      text: '这是一张图。逐行列出图里的文字，并说明每一行在图片的左边还是右边。如果没有文字就说明你看到了什么。',
    },
    { type: 'image_url', image_url: { url: `data:${mime};base64,${b64}`, detail: 'high' } },
  ],
  '2) deepseek-flash 视觉',
)

console.log('\n──────── 结论 ────────')
console.log(`模型名可用：${ok1 ? '✓' : '✗'}`)
console.log(`能接受图片：${ok2 ? '✓' : '✗'}`)
if (!ok1) {
  console.log('\n模型名不通，可能要用别的名字或 Key 没开通这个模型。')
  console.log('把上面的失败响应发给我。')
} else if (!ok2) {
  console.log('\n模型能用但图片被拒。看失败响应里的 message 说什么。')
} else if (!imgPath) {
  console.log('\n连通性没问题。想验证真实识别，再带一张微信截图路径跑一次。')
}
