import type { AnalyzeResult } from '../shared/analyze'
import type { Profile } from '../types'

export const DEMO_PROFILE: Profile = {
  gender: '男',
  mbti: 'INTP',
  personality: '内向',
  habits: ['惜字如金', '爱用表情', '爱开玩笑'],
  minefields: ['讨厌被说教', '讨厌被冷处理'],
}

export interface DemoContact {
  nickname: string
  relation: string
  goal: string
  chat: string
  /** 预置的示例结果：有它就不调模型，直接把这段展示出来。 */
  result: AnalyzeResult
}

const noSearch: Pick<AnalyzeResult, 'searchQuery'> = { searchQuery: '' }

/**
 * 四段示例关系。每段的「结果」都是写死的，
 * 演示模式点进去直接看到这套，不花模型调用；
 * 用户一旦改了聊天内容，就回到真实分析。
 */
export const DEMO_CONTACTS: DemoContact[] = [
  {
    nickname: '老板',
    relation: '上司',
    goal: '确认',
    chat: `我：李总，上次跟您提的那个调岗的事，您这边考虑得怎么样了？
对方：这事急不得，再看看吧。`,
    result: {
      ...noSearch,
      intent: {
        verdict: '含糊拖延',
        note: '没同意也没拒绝，把决定权先攥在自己手里，态度还没亮明。',
      },
      signal: { emotion: '平静，略带保留', strength: 0.45 },
      evidence: [
        {
          quote: '再看看吧',
          why: '没有给出明确答复，也没有时间点，属于开放式推托，不是肯定也不是否定。',
        },
      ],
      replies: [
        {
          tone: '稳妥',
          content: '好的李总，那我先把手头事做好，有需要您随时叫我 🙂',
          cost: '对话暂停，先不催，等老板主动给答复。',
        },
        {
          tone: '主动',
          content: '李总，方便的话您能不能大概说下我还缺哪块，我好补一下？🤔',
          cost: '老板会说出顾虑，你的态度进一步明朗，对话继续推进。',
        },
        {
          tone: '降温',
          content: '行，那我不催您啦，您慢慢想 😌',
          cost: '对话暂停，不给老板压迫感，避免把关系弄僵。',
        },
      ],
      trap: {
        content: '您到底同不同意？给个准话呗。',
        why: '逼问式要结果，容易让对方更想往后拖。',
      },
    },
  },
  {
    nickname: '小美',
    relation: '暧昧对象',
    goal: '推进',
    chat: `我：这周末有空吗？新开了家店，一起去坐坐？
对方：你人挺好的，也挺照顾我的。`,
    result: {
      ...noSearch,
      intent: {
        verdict: '示好但留距离',
        note: '夸了你一句，可没有往暧昧或约会方向接，好感有，推进还没跟上。',
      },
      signal: { emotion: '温和，偏犹豫', strength: 0.4 },
      evidence: [
        {
          quote: '人挺好的',
          why: '礼貌性肯定；整句话里没有约会、独处、未来安排这类推进词，更像朋友式评价。',
        },
      ],
      replies: [
        {
          tone: '稳妥',
          content: '哈哈被你夸得有点不好意思了 😳，那下次有啥好玩的我再喊你',
          cost: '保持现有节奏，不逼对方表态，关系稳稳往前挪一点。',
        },
        {
          tone: '主动',
          content: '那这周末别宅家了，我订位，就去那家店坐坐？☕',
          cost: '把口头好感落到一次具体见面上，看她接不接，能直接看出态度。',
        },
        {
          tone: '降温',
          content: '行呗，那你先忙你的，有事随时找我 🙂',
          cost: '退回朋友位，不硬推，给双方留余地。',
        },
      ],
      trap: {
        content: '你到底喜不喜欢我？给个痛快话。',
        why: '一句话把对方架住，容易把刚有的好感吓跑。',
      },
    },
  },
  {
    nickname: '妈',
    relation: '父母',
    goal: '修复',
    chat: `我：妈，之前是我说话太冲了，想跟您好好聊聊。
对方：我懒得跟你说，你爱咋样咋样。`,
    result: {
      ...noSearch,
      intent: {
        verdict: '赌气疏远',
        note: '用冷淡和狠话表达还在生气，不是真的从此不管你；话越冲，说明越在意。',
      },
      signal: { emotion: '委屈 + 生气', strength: 0.72 },
      evidence: [
        {
          quote: '懒得说 / 爱咋样咋样',
          why: '带情绪的气话，真要放下了反而不会这样讲；情绪还挂在上面，说明台阶还没给。',
        },
      ],
      replies: [
        {
          tone: '稳妥',
          content: '妈，我知道您还在气头上，我不顶嘴，等您愿意了我再跟您说 🫂',
          cost: '先把火降下来，不再硬碰硬，等情绪松一点再谈。',
        },
        {
          tone: '主动',
          content: '妈，晚上给您打个电话行不行？我把想法慢慢讲给您听，您也听听我的顾虑 🙂',
          cost: '主动递台阶，把僵局转成一次沟通，关系往回暖走。',
        },
        {
          tone: '降温',
          content: '那我先不打扰您，您消消气，我回头再找您 😔',
          cost: '暂时退开，给双方空间，避免越说越僵。',
        },
      ],
      trap: {
        content: '行，那以后您也别管我了。',
        why: '顺着气话往上顶，等于把修复的路堵死，也踩了冷处理的雷。',
      },
    },
  },
  {
    nickname: '闲鱼买家',
    relation: '买家',
    goal: '看懂',
    chat: `我：详情里的成色和配件都写了，您可以先看看。
我：我自己闲置的，不是商家
对方：你这东西能不能再便宜点？我诚心要。`,
    result: {
      ...noSearch,
      intent: {
        verdict: '试探压价',
        note: '先拿「诚心要」铺垫，看你松不松口，目前还没下定决心下单。',
      },
      signal: { emotion: '平和，带点谈判感', strength: 0.5 },
      evidence: [
        {
          quote: '诚心要',
          why: '常见话术，紧跟着就是「便宜点」，核心诉求是砍价而不是直接拍；真爽快的买家会先问细节和发货。',
        },
      ],
      replies: [
        {
          tone: '稳妥',
          content: '价格已经是实价了，不刀，成色配件详情里都写清楚了 👀',
          cost: '守住价格，看对方接不接受，诚意够不够自然看得出。',
        },
        {
          tone: '主动',
          content: '你心里大概多少？合适我就出，不合适我就继续挂着 😄',
          cost: '让对方先亮底牌，你再判断是真买家还是纯砍价。',
        },
        {
          tone: '降温',
          content: '不急，你先对比别家，想好了再找我 🙂',
          cost: '把节奏拿回自己手里，不被对方带着压价。',
        },
      ],
      trap: {
        content: '那你说多少？我都可以商量。',
        why: '先把底牌露出去，后面就只能一直让步，被动挨砍。',
      },
    },
  },
]
