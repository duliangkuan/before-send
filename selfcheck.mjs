// 本地服务自检：确认前端和后端都起来了。
// 双击 selfcheck.bat 运行。
function line(s) {
  console.log(s)
}

line('=== 本机服务自检 ===')
line('')

const checks = [
  { key: 'front', name: '前端 Vite (5173)', url: 'http://127.0.0.1:5173/' },
  { key: 'back', name: '后端 Fastify (3001)', url: 'http://127.0.0.1:3001/api/health' },
]

const ok = {}

for (const c of checks) {
  try {
    const res = await fetch(c.url, { signal: AbortSignal.timeout(5000) })
    ok[c.key] = res.ok
    if (res.ok) {
      line(`[OK] ${c.name}`)
    } else {
      line(`[!] ${c.name} 返回 ${res.status}（服务在，但有错误）`)
    }
  } catch (err) {
    ok[c.key] = false
    line(`[X] ${c.name} 连不上 — ${err.message}`)
  }
}

line('')
line('=== 判定 ===')
line('')

if (ok.front && ok.back) {
  line('两个都正常。打开 http://localhost:5173 就能用了。')
} else if (!ok.front && !ok.back) {
  line('两个都没跑。双击 start-dev.bat，等它打出 VITE ready 和 [api] ready。')
} else if (!ok.front) {
  line('后端在跑，前端没跑。重启 start-dev.bat 试试。')
} else {
  line('前端在跑，后端没跑。页面能打开，但点分析会失败。')
  line('看「别关我」那个窗口里 [api] 部分有没有红字。')
}
