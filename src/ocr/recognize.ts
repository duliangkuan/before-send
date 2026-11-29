export interface OcrLine {
  who: 'me' | 'them'
  text: string
}

export interface OcrProgress {
  /** 给用户看的中文状态 */
  label: string
  /** 0-1 */
  ratio: number
}

/**
 * 把图片压到合适大小再传。
 * 手机截图动辄 2-4MB，base64 后更大，既慢又可能超请求上限。
 * 2000px + 0.92 质量：能保住小表情的细节（一个表情约 60 像素），
 * 又不至于把请求撑爆。
 */
async function toDataUrl(file: File, maxSide = 2000): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    throw new Error('浏览器不支持图片处理')
  }
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  return canvas.toDataURL('image/jpeg', 0.92)
}

/**
 * 读一张聊天截图，返回「谁说了什么」。
 *
 * 识别交给服务端的视觉模型 —— 它看得懂气泡在左还是在右，
 * 也能把表情包描述出来，比在浏览器里抠字靠谱得多。
 */
export async function recognizeChatImage(
  file: File,
  onProgress?: (p: OcrProgress) => void,
): Promise<OcrLine[]> {
  onProgress?.({ label: '正在压缩图片…', ratio: 0.15 })
  const image = await toDataUrl(file)

  onProgress?.({ label: '正在读图里的聊天…', ratio: 0.45 })

  const res = await fetch('/api/parse-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image }),
  })

  const json = (await res.json().catch(() => ({}))) as {
    messages?: OcrLine[]
    error?: string
  }

  if (!res.ok) {
    throw new Error(json.error ?? '读图失败')
  }

  const messages = Array.isArray(json.messages) ? json.messages : []
  onProgress?.({ label: '读完了', ratio: 1 })

  return messages.map((m) => ({
    who: m.who === 'me' ? 'me' : 'them',
    text: typeof m.text === 'string' ? m.text : '',
  }))
}
