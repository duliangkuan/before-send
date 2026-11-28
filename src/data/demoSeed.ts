import type { Profile } from '../types'

export const DEMO_PROFILE: Profile = {
  gender: '男',
  mbti: 'INTP',
  personality: '内向',
  habits: ['惜字如金', '爱开玩笑'],
  minefields: ['讨厌被说教', '讨厌被冷处理'],
}

export interface DemoContact {
  nickname: string
  relation: string
  goal: string
  chat: string
}

/**
 * 四段示例关系，覆盖四种不同的"代价"：
 * 丢项目 / 错过窗口 / 她难过三天 / 被砍价纠缠。
 * 演示模式会连带把每段的聊天记录预填进去。
 */
export const DEMO_CONTACTS: DemoContact[] = [
  {
    nickname: '老板',
    relation: '上司',
    goal: '修复',
    chat: `我：李总，方案我改完了，您看下
老板：在开会，晚点说`,
  },
  {
    nickname: 'A',
    relation: '暧昧对象',
    goal: '推进',
    chat: `我：周末有空吗
A：最近有点忙
我：哦哦，那你先忙`,
  },
  {
    nickname: '妈',
    relation: '父母',
    goal: '维持',
    chat: `妈：你怎么又不回我
妈：问你吃饭没有
妈：是不是又熬夜了`,
  },
  {
    nickname: '闲鱼买家',
    relation: '买家或卖家',
    goal: '维持',
    chat: `买家：能便宜点吗
买家：150 我这就拍了
买家：不卖我就看别人家的了`,
  },
]
