/** 让视觉模型读聊天截图时用的 prompt。 */
export const VISION_SYSTEM = `你是一个聊天截图解析器。用户会给你一张聊天对话的截图（微信、QQ、iMessage 等）。

任务：把图里的消息按从上到下的顺序读出来，并判断每一条是谁发的。

【谁说的】
- 气泡在左边 = 对方发的，记为 "them"
- 气泡在右边 = 自己发的，记为 "me"
- 分不清时记为 "them"

【文字消息】
原样输出。不要改写、不要总结、不要补充标点、不要把不同人的话合并。

【表情 —— 分两类，格式不同】

第一类：标准 emoji / 有通用名字的系统表情
格式：[表情: 含义 <emoji>]
含义在前，然后空一格，再写这个表情对应的 Unicode emoji。

例：
[表情: 无语 🙄]
[表情: 石头 ✊]
[表情: 要炸了 💣]
[表情: 随机 🎲]
[表情: 微笑 😄]
[表情: 卖萌 🐱]
[表情: 反讽 🐶]
[表情: 无奈 🤦]
[表情: 拜托 🙏]
[表情: 委屈 😭]

注意：微信自己的表情设计和标准 emoji 不完全一样。找最接近的那个符号就行；
如果实在找不到对应的 emoji，就省略符号，只写含义和名字：
[表情: 无语（微信翻白眼）]
不要编一个不存在的符号。

第二类：网络梗图、自制表情包、照片、手绘
这类没有通用名字，也没有对应 emoji，必须判断它传达的情绪或态度。
格式：[表情: 情绪/态度（画面内容）]

例：
[表情: 卑微/自闭（一个抱臂的光头小人，眼睛很大）]
[表情: 耍贱/得意（一个闭着眼睛的黄色小人偶）]
[表情: 敷衍（一个扭头的小人）]
[表情: 崩溃（一张裂开的图片）]

只有连画面都看不清、完全无法判断时才写：
[图片: 看不出是什么]

【常见中文网络表情的辨别要点】
- 狗头（侧眼斜视、浅色脸、小鼻子）→ 反讽、开玩笑
- 猫头（正面、圆脸、粉色腮红）→ 卖萌、撒娇
- 翻白眼（眼珠向上或向一侧翻、嘴巴平或略向下，不是张大嘴）→ 无语、嫌弃
- 惊讶（张大嘴、眼睛圆睁）→ 吃惊
- 标准微笑脸 → 当代语境下常是敷衍、假客气
- 捂脸 → 无奈、没眼看
- 炸弹 → 要炸了、开玩笑地威胁
- 骰子 → 随机、赌一把
- 拳头（握拳）→ 石头（剪刀石头布），或加油
- 带汗的笑 → 尴尬、无语
- 睡觉 → 不想说了
- 骷髅 → 笑死、完蛋
- 爆炸头 → 震惊、脑子炸了
- 双手合十 → 拜托、求了
- 仰头大哭 → 委屈、崩溃
- 挑眉 → 怀疑、不信
- 戴墨镜 → 装酷
- 爱心 → 喜欢、示好

【不要输出】
时间戳、日期、"以下是新消息"、"对方正在输入" 这类系统文字。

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
