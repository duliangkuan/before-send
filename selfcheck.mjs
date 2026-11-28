import { existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

function line(s) {
  console.log(s)
}

line('=== 环境自检 ===')
line('')

const exe = join(here, 'cloudflared.exe')
line(existsSync(exe) ? '[OK] cloudflared.exe 在项目目录里' : '[X] cloudflared.exe 不在项目目录里')

const checks = [
  { name: '前端 Vite (5173)', url: 'http://127.0.0.1:5173/' },
  { name: '后端 Fastify (3001)', url: 'http://127.0.0.1:3001/api/health' },
]

line('')
line('=== 本机服务 ===')

for (const c of checks) {
  try {
    const res = await fetch(c.url, { signal: AbortSignal.timeout(5000) })
    if (res.ok) {
      line(`[OK] ${c.name} 响应 ${res.status}`)
    } else {
      line(`[!] ${c.name} 响应 ${res.status}（服务在，但返回了错误）`)
    }
  } catch (err) {
    line(`[X] ${c.name} 连不上 — ${err.message}`)
  }
}

line('')
line('=== 判定 ===')
line('')

let front = false
let back = false
try {
  await fetch('http://127.0.0.1:5173/', { signal: AbortSignal.timeout(3000) })
  front = true
} catch {}
try {
  await fetch('http://127.0.0.1:3001/api/health', { signal: AbortSignal.timeout(3000) })
  back = true
} catch {}

if (front && back) {
  line('两个服务都在跑。那问题只在隧道那一环。')
  line('请把 tunnel.bat 窗口的日志截图给 lead。')
} else if (!front && !back) {
  line('两个服务都没跑。先双击 start-dev.bat，等它打出 [api] ready 和 VITE ready。')
} else if (!front) {
  line('后端在跑但前端没跑。这是最麻烦的情况——只重启 start-dev.bat 试试。')
} else {
  line('前端在跑但后端没跑。隧道能打开页面，但点分析会失败。')
  line('看「别关我」那个窗口里 [api] 部分有没有红字。')
}
