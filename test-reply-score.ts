import { pickBest, scoreReplies } from './functions/_shared/reply-score.ts'

const CHAT_CASE4 =
  '我：有时间一起吃饭吗？打字感觉不能表达真实意思\nta：周三吧我明天有事\n我：好的\n' +
  'ta：你能网上讲吗，我不是很想出去吃饭，我最近也没有什么多的钱出去吃饭\n' +
  '我：我请你吃，如果不想去就算了\n' +
  'ta：我不是很想出去吃，今天在外面走一天已经很累了，如果能在学校说就在学校说吧'

/** 截图里那版（差） */
const badCase4 = {
  replies: [
    { tone: '稳妥', content: '行呀，那咱们周三在学校说呗😊', cost: '对话能自然延续，不会冷场，气氛保持轻松' },
    { tone: '主动', content: '那周三你想在学校哪个地方聊呀🙄', cost: '主动递话，对方大概率会给具体地点' },
    { tone: '降温', content: '好的，那你周三有空咱们再定具体时间哈😊', cost: '本次对话基本结束，下次大概率我先开口' },
  ],
  trap: { content: '行吧，那你自行安排吧', why: '用了终结话题的词，会让对方觉得被敷衍' },
}

/** 今晚真机跑出来那版（好） */
const goodCase4 = {
  replies: [
    { tone: '稳妥', content: '那就在学校说，有空吗？', cost: '对话继续，阿古大概率会说学校见面的时间' },
    { tone: '主动', content: '我去学校找你呀，行不？', cost: '阿古可能同意，对话不会断，你先开话头' },
    { tone: '降温', content: '那等你有空再说吧', cost: '对话暂时结束，下次大概率你先开话头' },
  ],
  trap: { content: '你是不是不想见我才找借口？', why: '会让阿古觉得被误解，引发矛盾' },
}

/** 今晚案例1 那版：稳妥只道歉 + cost 写成降温代价 */
const case1 = {
  replies: [
    { tone: '稳妥', content: '抱歉，是我没找对话题', cost: '对话暂时中断，对方大概率不会主动开新话题' },
    { tone: '主动', content: '那你爱吃的盖饭是什么？', cost: '对方可能回复，对话能继续推进' },
    { tone: '降温', content: '好的，我知道了', cost: '对话结束，短期内双方都不会主动联系' },
  ],
  trap: { content: '我只是随便问问你别多想啊', why: '会显得你刻意辩解，加重对方反感' },
}

const bad = scoreReplies({ ...badCase4, chat: CHAT_CASE4 })
const good = scoreReplies({ ...goodCase4, chat: CHAT_CASE4 })
const c1 = scoreReplies({ ...case1, chat: '我：吃饭了吗\nta：吃了\n我：吃的什么啊？\nta：青椒肉丝盖浇饭\n我：好吃吗\nta：如果你不会聊天，就不要硬聊' })

const picked = pickBest([badCase4, goodCase4], CHAT_CASE4)

const checks: [string, boolean, string][] = [
  ['好版拿满分', good.score === 100, `score=${good.score} issues=${good.issues.join('；') || '无'}`],
  ['差版被扣分', bad.score < good.score, `score=${bad.score} issues=${bad.issues.join('；')}`],
  ['差版扣在 trap 撞车', bad.issues.some((i) => i.includes('trap')), bad.issues.join('；')],
  ['差版扣在负面 emoji', bad.issues.some((i) => i.includes('🙄')), bad.issues.join('；')],
  ['案例1 扣在只道歉', c1.issues.some((i) => i.includes('道歉')), c1.issues.join('；')],
  ['案例1 扣在 cost', c1.issues.some((i) => i.includes('cost')), c1.issues.join('；')],
  ['择优选中好版', picked.best === goodCase4, `picked score=${picked.score}`],
]

let failed = 0
for (const [name, ok, detail] of checks) {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (${detail})`)
}
console.log(failed === 0 ? '\nALL PASS' : `\n${failed} FAILED`)
process.exitCode = failed === 0 ? 0 : 1
