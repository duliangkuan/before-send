interface Env {
  DEEPSEEK_API_KEY?: string
  ZHIHU_ACCESS_SECRET?: string
}

interface Ctx {
  env: Env
}

export async function onRequestGet(ctx: Ctx): Promise<Response> {
  const body = {
    ok: true,
    hasDeepSeekKey: Boolean(ctx.env.DEEPSEEK_API_KEY),
    hasZhihuSecret: Boolean(ctx.env.ZHIHU_ACCESS_SECRET),
    runtime: 'cloudflare-pages-functions',
  }
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
