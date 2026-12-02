import { useEffect, useState } from 'react'

/**
 * 开屏封面：一张水墨图铺满全屏，点一下（或空格/回车/滚动）淡出进主界面。
 *
 * 图片放在 public/cover.png。图缺失时退化成墨色渐变 + 文字，不会白屏。
 * 动效全部用 CSS，尊重系统的「减少动态效果」设置。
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
      <style>{`
        @keyframes cover-in {
          from { opacity: 0; transform: scale(1.02); }
          to   { opacity: 1; transform: scale(1); }
        }
        @keyframes cover-drift {
          0%   { transform: scale(1.12) translate3d(-1.5%, -1%, 0); }
          100% { transform: scale(1.18) translate3d(1.5%, 1%, 0); }
        }
        @keyframes cover-breathe {
          0%   { transform: scale(1) translate3d(0, 0, 0); }
          100% { transform: scale(1.04) translate3d(0, -1.2%, 0); }
        }
        .cover-fade { animation: cover-in 500ms ease-out both; }
        .cover-drift { animation: cover-drift 16s ease-in-out infinite alternate; }
        .cover-breathe { animation: cover-breathe 12s ease-in-out infinite alternate; }
        @media (prefers-reduced-motion: reduce) {
          .cover-fade, .cover-drift, .cover-breathe { animation: none !important; }
        }
      `}</style>

      {hasImage && (
        <>
          {/* 铺底层：同一张图放大 + 模糊，缓慢漂移 —— 让竖屏留白延续山影，也带来云雾流动感 */}
          <img
            src="/cover.png"
            alt=""
            aria-hidden
            className="cover-drift absolute inset-0 h-full w-full object-cover blur-2xl"
            style={{ opacity: 0.55 }}
          />
          {/* 主图：竖屏完整显示，横屏铺满；极缓呼吸 */}
          <img
            src="/cover.png"
            alt=""
            onError={() => setHasImage(false)}
            className="cover-fade cover-breathe absolute inset-0 h-full w-full object-contain sm:object-cover"
          />
        </>
      )}

      {!hasImage && (
        <div className="cover-fade relative text-center">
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
