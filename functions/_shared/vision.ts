/** 让视觉模型读聊天截图时用的 prompt。 */
export const VISION_SYSTEM = `你是一个聊天截图解析器。用户会给你一张聊天对话的截图（微信、QQ、iMessage 等）。

任务：把图里的消息按从上到下的顺序读出来，并判断每一条是谁发的。

【谁说的】
- 气泡在左边 = 对方发的，记为 "them"
- 气泡在右边 = 自己发的，记为 "me"
- 分不清时记为 "them"

【文字消息】
原样输出。不要改写、不要总结、不要补充标点、不要合并不同的人说的话。

【表情和图片 —— 重要】
统一格式：[表情: 含义（它是什么）]
含义在前，名称在后。必须同时给出这两部分。

常见中文网络表情参考（照着对照，不要自由发挥）：
- 狗头（侧眼斜视、浅色脸、小鼻子）→ 反讽、开玩笑、别当真
- 猫头（正面、圆脸、粉色腮红）→ 卖萌、撒娇
- 翻白眼 → 无语、嫌弃
- 标准微笑脸 → 在当代语境下常是敷衍、假客气
- 捂脸 → 无奈、没眼看
- 炸弹 → 要炸了、开玩笑地威胁
- 骰子 → 随机、赌一把
- 拳头 → 石头（剪刀石头布）、或加油
- 带汗的笑 → 尴尬、无语
- 睡觉 → 不想说了
- 骷髅 → 笑死、完蛋
- 爆炸头 → 震惊、脑子炸了
- 双手合十 → 拜托、求了
- 仰头大哭 → 委屈、崩溃
- 挑眉 → 怀疑、不信
- 戴墨镜 → 装酷
- 爱心 → 喜欢、示好

输出示例：
[表情: 开心（咧嘴笑）]
[表情: 反讽（狗头）]
[表情: 无语（翻白眼）]
[表情: 卑微（一个跪着的小白人）]
[表情: 耍贱（贱兮兮的黄色小人）]
[表情: 要炸了（炸弹）]
[表情: 石头（握拳）]

如果一张图你既看不出它是什么、也判断不出情绪，就写：
[图片: 看不出是什么]
绝对不要编号、不要猜测、不要编一个含义蒙过去。

【不要输出的内容】
- 时间戳、日期、"以下是新消息"、"对方正在输入" 这类系统文字
- 重复的占位文字、空白

【输出格式】
只输出一个 JSON 对象，不要任何解释，不要 markdown 代码块：

{
  "messages": [
    { "who": "them", "text": "第一条消息" },
    { "who": "me", "text": "第二条消息" }
  ]
}`

export const VISION_USER = `请读这张聊天截图，按上面的规则输出 JSON。`

export interface ParsedMessage {
  who: 'me' | 'them'
  text: string
}

/**
 * 从模型返回的文本里抽出 messages 数组。
 * 模型偶尔会包一层 markdown 代码块或加一句废话，所以不能直接 JSON.parse。
 */
export function parseVisionResult(raw: string): ParsedMessage[] {
  let text = raw.trim()

  // 去掉 ```json ... ``` 包裹
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fenced) text = fenced[1].trim()

  // 从第一个 { 到最后一个 } 之间截取
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start >= 0 && end > start) text = text.slice(start, end + 1)

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return []
  }

  const list =
    parsed && typeof parsed === 'object' && Array.isArray((parsed as { messages?: unknown }).messages)
      ? ((parsed as { messages: unknown[] }).messages ?? [])
      : Array.isArray(parsed)
        ? parsed
        : []

  const out: ParsedMessage[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const who = rec.who === 'me' ? 'me' : 'them'
    const text = typeof rec.text === 'string' ? rec.text.trim() : ''
    if (!text) continue
    out.push({ who, text })
  }
  return out
}
