import { filterHitsByRelation, relationFamily } from './functions/_shared/relation-filter.ts'

type Hit = { title: string; excerpt?: string }

function run(relation: string, hits: Hit[]) {
  return filterHitsByRelation(hits, relation)
}

const checks: [string, boolean, string][] = []

// 1. 用户报的那个问题：朋友关系，却推来恋人贴
{
  const hits: Hit[] = [
    { title: '男朋友不主动找我怎么办？', excerpt: '我们在一起半年，他很少主动约我' },
    { title: '朋友总拒绝我的邀约，是不是不想理我', excerpt: '大学室友，每次约饭都说忙' },
  ]
  const out = run('朋友', hits)
  checks.push(['朋友关系：恋人贴被拦掉', out.hits.length === 1 && out.hits[0].title.includes('朋友'), JSON.stringify(out.hits.map((h) => h.title))])
  checks.push(['朋友关系：拦截计数正确', out.dropped === 1, `dropped=${out.dropped}`])
  checks.push(['朋友关系：族判定为 friend', out.family === 'friend', out.family])
}

// 2. 全部是恋爱贴 → 全丢，前端会显示"跟朋友关系不合适"
{
  const out = run('朋友', [
    { title: '女朋友生气了怎么哄' },
    { title: '老公不回家怎么办' },
  ])
  checks.push(['朋友关系：全是恋爱贴时返回空', out.hits.length === 0 && out.dropped === 2, `kept=${out.hits.length} dropped=${out.dropped}`])
}

// 3. 伴侣关系不该被误杀
{
  const out = run('伴侣', [{ title: '男朋友不主动找我怎么办' }])
  checks.push(['伴侣关系：恋爱贴保留', out.hits.length === 1, `family=${out.family} kept=${out.hits.length}`])
}

// 4. 职场关系拦恋爱贴
{
  const out = run('上司', [
    { title: '男朋友不回消息是在忙吗' },
    { title: '老板说「可以」是什么意思，怎么接话' },
  ])
  checks.push(['上司关系：恋爱贴被拦', out.hits.length === 1 && out.hits[0].title.includes('老板'), JSON.stringify(out.hits.map((h) => h.title))])
}

// 5. 家庭关系不拦「对象/催婚」这类高频词
{
  const out = run('父母', [{ title: '我妈催我找对象，怎么回' }])
  checks.push(['父母关系：催婚贴保留', out.hits.length === 1, `family=${out.family}`])
}

// 6. 自定义关系不筛
{
  const out = run('二舅的邻居', [{ title: '随便什么标题' }])
  checks.push(['自定义关系：不筛选', out.hits.length === 1 && out.family === 'other', out.family])
}

// 7. 命中关系词的排在前面
{
  const out = run('朋友', [
    { title: '如何和陌生人破冰' },
    { title: '朋友之间怎么拒绝邀约不伤感情' },
  ])
  checks.push(['朋友关系：相关度高的排前面', out.hits[0].title.includes('朋友之间'), out.hits.map((h) => h.title).join(' | ')])
}

checks.push(['房源类关系走 other', relationFamily('房东') === 'other', relationFamily('房东')])

// 10. 目标只改排序、不改去留
{
  const hits: Hit[] = [
    { title: '朋友闹僵了怎么缓和' },
    { title: '怎么体面地淡出一个朋友' },
  ]
  const repair = filterHitsByRelation(hits, '朋友', '修复')
  const quit = filterHitsByRelation(hits, '朋友', '收手')
  checks.push(['目标=修复：缓和那条排第一', repair.hits[0].title.includes('缓和'), repair.hits.map((h) => h.title).join(' | ')])
  checks.push(['目标=收手：淡出那条排第一', quit.hits[0].title.includes('淡出'), quit.hits.map((h) => h.title).join(' | ')])
  checks.push(['目标不同但都不丢条', repair.hits.length === 2 && quit.hits.length === 2, `repair=${repair.hits.length} quit=${quit.hits.length}`])
}

// 11. 目标不能把跨关系内容「救活」
{
  const out = filterHitsByRelation([{ title: '男朋友冷战怎么和好' }], '朋友', '修复')
  checks.push(['目标=修复也不能救活恋人贴', out.hits.length === 0, `kept=${out.hits.length}`])
}

// 8. 真机抓到的漏网：朋友关系下「女孩」「异性」向的内容一律按更严的关系筛
{
  const out = run('朋友', [
    { title: '一个女孩和我聊的火热，但又拒绝和我单独吃饭是个什么意思?' },
    { title: '异性愿意陪你聊天但是「约不出来」' },
  ])
  checks.push(['朋友关系：女孩/异性向内容全拦', out.hits.length === 0, JSON.stringify(out.hits.map((h) => h.title))])
}

// 8b. 真正的朋友向内容不能被误杀
{
  const out = run('朋友', [
    { title: '以前很要好的朋友总是约不出来应该怎么办?' },
    { title: '如何应对不喜欢见、但却不得不见的朋友?' },
  ])
  checks.push(['朋友关系：真朋友贴两条都保留', out.hits.length === 2, JSON.stringify(out.hits.map((h) => h.title))])
}

// 9. 职场关系也别推恋爱内容
{
  const out = run('同事', [{ title: '约女孩子出去被拒绝怎么办' }])
  checks.push(['同事关系：约会向内容被拦', out.hits.length === 0, `kept=${out.hits.length}`])
}

let failed = 0
for (const [name, ok, detail] of checks) {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (${detail})`)
}
console.log(failed === 0 ? '\nALL PASS' : `\n${failed} FAILED`)
process.exitCode = failed === 0 ? 0 : 1
