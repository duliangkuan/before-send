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
 * 识别引擎用 CDN 动态加载，不打进构建产物。
 * 这样 npm 依赖里不需要 tesseract.js，构建轻、也不容易在
 * Windows / Vercel 上出各种打包问题。
 */
const OCR_CDNS = [
  'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
  'https://unpkg.com/tesseract.js@5.1.1/dist/tesseract.min.js',
  'https://fastly.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
]

interface OcrWorker {
  recognize: (image: File | string | Blob) => Promise<{ data: unknown }>
  terminate: () => Promise<unknown>
}

interface TesseractGlobal {
  createWorker: (
    lang: string,
    oem?: number,
    options?: Record<string, unknown>,
  ) => Promise<OcrWorker>
}

declare global {
  interface Window {
    Tesseract?: TesseractGlobal
  }
}

async function loadTesseract(onProgress?: (p: OcrProgress) => void): Promise<TesseractGlobal> {
  if (window.Tesseract) return window.Tesseract

  for (const url of OCR_CDNS) {
    try {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script')
        script.src = url
        script.async = true
        script.onload = () => resolve()
        script.onerror = () => reject(new Error('script load failed'))
        document.head.appendChild(script)
        onProgress?.({ label: '正在加载识别引擎…', ratio: 0.05 })
      })
      if (window.Tesseract) return window.Tesseract
    } catch {
      // 换下一个 CDN
    }
  }

  throw new Error('识别引擎加载失败')
}

const STATUS_LABEL: Record<string, string> = {
  'loading tesseract core': '正在准备识别引擎…',
  'initializing tesseract': '正在准备识别引擎…',
  'loading language traineddata': '正在下载中文识别包（第一次会比较久）…',
  'initializing api': '正在初始化…',
  'recognizing text': '正在读图里的字…',
}

function labelFor(status: string): string {
  return STATUS_LABEL[status] ?? '正在处理…'
}

/** 时间戳、日期这类行不是聊天内容，扔掉。 */
function isNoise(text: string): boolean {
  const t = text.trim()
  if (!t) return true
  if (t.length <= 1) return true
  if (/^\d{1,2}:\d{2}$/.test(t)) return true
  if (/^(昨天|前天|今天|上午|下午|晚上|凌晨|中午)\s*\d{0,2}:?\d{0,2}$/.test(t)) return true
  if (/^\d{4}年\d{1,2}月\d{1,2}日/.test(t)) return true
  if (/^(以下是新消息|查看更多消息|对方正在输入)/.test(t)) return true
  return false
}

interface RawLine {
  text?: unknown
  bbox?: { x0?: unknown; x1?: unknown }
}

/**
 * 识别一张聊天截图，并判断每句话是谁说的。
 *
 * 关键点：微信里对方的气泡靠左、自己的靠右。
 * OCR 会给每个文本行的坐标，拿它的水平中点跟图片中线比一比，
 * 就能判断这条消息在左边还是右边 —— 这一步几乎不会错。
 */
export async function recognizeChatImage(
  file: File,
  onProgress?: (p: OcrProgress) => void,
): Promise<OcrLine[]> {
  const Tesseract = await loadTesseract(onProgress)

  const worker = await Tesseract.createWorker('chi_sim', 1, {
    logger: (m: { status?: string; progress?: number }) => {
      const status = typeof m.status === 'string' ? m.status : ''
      const ratio = typeof m.progress === 'number' ? m.progress : 0
      onProgress?.({ label: labelFor(status), ratio })
    },
  })

  try {
    const { data } = await worker.recognize(file)

    // OCR 的返回结构没有完整类型声明，先转成通用结构再按类型取值。
    const raw = data as unknown as Record<string, unknown>
    const imageWidth = typeof raw.imageWidth === 'number' ? raw.imageWidth : 0
    const rawLines = Array.isArray(raw.lines) ? (raw.lines as RawLine[]) : []

    const out: OcrLine[] = []

    for (const line of rawLines) {
      const text = typeof line.text === 'string' ? line.text.trim() : ''
      if (isNoise(text)) continue

      const x0 = typeof line.bbox?.x0 === 'number' ? line.bbox.x0 : 0
      const x1 = typeof line.bbox?.x1 === 'number' ? line.bbox.x1 : 0
      const center = (x0 + x1) / 2

      // 图片宽度拿不到就退化成「对方」——用户还能点一下改。
      const who: 'me' | 'them' = imageWidth > 0 && center > imageWidth / 2 ? 'me' : 'them'
      out.push({ who, text })
    }

    return out
  } finally {
    await worker.terminate()
  }
}
