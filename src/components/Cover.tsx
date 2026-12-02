import { useEffect, useState } from 'react'

/**
 * 开屏封面：一张水墨图铺满全屏，点一下（或空格/回车/滚动）淡出进主界面。
 *
 * 图片放在 public/cover.png。图缺失时退化成墨色渐变 + 文字，不会白屏。
 */
export default function Cover({ onEnter }: { onEnter: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const [hasImage, setHasImage] = useState(true)

  function enter() {
    if (leaving) return
    setLeaving(true)
    window.setTimeout(onEnter, 420)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') enter()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div
      onClick={enter}
      className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center"
      style={{
        opacity: leaving ? 0 : 1,
        transition: 'opacity 420ms ease',
        background: 'radial-gradient(120% 100% at 50% 18%, #f8f5ef 0%, #e9e3d7 46%, #cdc5b6 100%)',
      }}
    >
      {hasImage && (
        <>
          {/* 铺底层：同一张图放大 + 模糊，让竖屏的留白延续山影，避免出现「贴图感」 */}
          <img
            src="/cover.png"
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl"
            style={{ opacity: 0.55 }}
          />
          {/* 主图：竖屏完整显示，横屏铺满 */}
          <img
            src="/cover.png"
            alt=""
            onError={() => setHasImage(false)}
            className="absolute inset-0 h-full w-full object-contain sm:object-cover"
          />
        </>
      )}

      {!hasImage && (
        <div className="relative text-center">
          <p className="text-5xl tracking-[0.2em]" style={{ color: '#2f2b25' }}>
            看山鉴
          </p>
          <p className="mt-4 text-sm tracking-[0.35em]" style={{ color: '#5a5348' }}>
            一叶知秋，一言鉴心
          </p>
          <p className="mt-16 text-xs tracking-[0.3em]" style={{ color: '#6b6459' }}>
            点击屏幕继续
          </p>
        </div>
      )}
    </div>
  )
}
