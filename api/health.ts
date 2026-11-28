export const config = { runtime: 'edge' }

export default async function handler(): Promise<Response> {
  const body = {
    ok: true,
    hasDeepSeekKey: Boolean(process.env.DEEPSEEK_API_KEY),
    hasZhihuSecret: Boolean(process.env.ZHIHU_ACCESS_SECRET),
    runtime: 'vercel-edge',
  }
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
