export const config = { runtime: 'edge' }

export default async function handler(): Promise<Response> {
  const hasArkKey = Boolean(process.env.ARK_API_KEY)
  const arModel = process.env.ARK_MODEL ?? ''

  const body = {
    ok: true,
    hasDeepSeekKey: Boolean(process.env.DEEPSEEK_API_KEY),
    hasArkKey,
    hasZhihuSecret: Boolean(process.env.ZHIHU_ACCESS_SECRET),
    judgeModel: 'deepseek-chat',
    // 这两个都配了才会走豆包；缺一个就降级回 DeepSeek 写回复。
    speakModel: hasArkKey && arModel ? arModel : '(未配置，将降级用 DeepSeek)',
    runtime: 'vercel-edge',
  }

  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
