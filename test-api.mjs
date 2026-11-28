const BASE = 'http://127.0.0.1:3001'

async function main() {
  console.log('=== 1. health ===')
  let health
  try {
    const res = await fetch(`${BASE}/api/health`)
    health = await res.json()
    console.log(JSON.stringify(health, null, 2))
  } catch (err) {
    console.log('[X] 连不上后端服务：' + err.message)
    console.log('    那个「别关我」的窗口还在吗？看到 [api] ready 了吗？')
    process.exit(1)
  }

  if (health.hasZhihuSecret) {
    console.log('[OK] 知乎密钥已载入')
  } else {
    console.log('[X] 没读到 ZHIHU_ACCESS_SECRET')
  }
  if (health.hasDeepSeekKey) {
    console.log('[OK] DeepSeek 密钥已载入')
  } else {
    console.log('[X] 没读到 DEEPSEEK_API_KEY')
  }

  console.log('')
  console.log('=== 2. zhihu search ===')
  const query = encodeURIComponent('怎么和上司沟通')
  try {
    const res = await fetch(`${BASE}/api/search?q=${query}&count=3`)
    const data = await res.json()

    if (data.note) {
      console.log('[!] ' + data.note)
    }

    if (Array.isArray(data.hits) && data.hits.length > 0) {
      console.log(`[OK] 拿到 ${data.hits.length} 条命中`)
      for (const hit of data.hits) {
        const votes = hit.votes > 0 ? `${hit.votes} 赞同` : '赞同数未知'
        console.log(`     - ${votes}  ${hit.title}`)
        console.log(`       ${hit.url}`)
      }
      console.log('')
      console.log('结论：知乎搜索通了，G5 的出处功能可以用。')
    } else {
      console.log('[X] 一条都没拿到')
      console.log('结论：搜索不通，先别测前端那个按钮。')
    }
  } catch (err) {
    console.log('[X] 搜索请求失败：' + err.message)
  }
}

main()
