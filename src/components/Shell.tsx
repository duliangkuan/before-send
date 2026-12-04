import type { ReactNode } from 'react'

/** 导航能到的一级页面。详情与新建是二级页，不在导航里。 */
export type ShellView =
  | 'profile'
  | 'chat'
  | 'demo'
  | 'history'
  | 'weekly'
  | 'liukanshan'
  | 'settings'

interface NavItem {
  key: ShellView
  label: string
}

/** 桌面左栏顺序：设置不在这里，它永远单独贴在最底部。 */
const MAIN_ITEMS: NavItem[] = [
  { key: 'profile', label: '我的画像' },
  { key: 'chat', label: '聊天模式' },
  { key: 'demo', label: '演示模式' },
  { key: 'history', label: '历史记录' },
  { key: 'weekly', label: '每周总结' },
  { key: 'liukanshan', label: '刘看山' },
]

const SETTINGS_ITEM: NavItem = { key: 'settings', label: '设置' }

/**
 * 手机底部 tab 只放 5 项，不加历史记录这一格：
 * 手机上从关系详情页右上角进历史。
 */
const MOBILE_ITEMS: NavItem[] = MAIN_ITEMS.filter((item) => item.key !== 'history')

/**
 * 品牌区字体：优先行楷（华文行楷），本机没有就退回楷体。
 * 只用系统已装字体，不引外部字体文件、不写 @font-face。
 */
const BRAND_FONT = '"STXingkai", "华文行楷", "KaiTi", "STKaiti", serif'

/**
 * 手绘抖动滤镜。
 * CSS 里的 filter: url(#sketch) 必须引用文档里真实存在的 SVG 节点，
 * 所以这里放一个 0×0 的内联 <svg>，只提供 defs，不占布局。
 */
function SketchFilter() {
  return (
    <svg width="0" height="0" aria-hidden focusable="false" style={{ position: 'absolute' }}>
      <defs>
        <filter id="sketch" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.02"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="1.5"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  )
}

const ICON_PROPS = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
}

/** 内联线条图标，不引第三方图标库。 */
function Icon({ name, size = 18 }: { name: ShellView; size?: number }) {
  const p = { ...ICON_PROPS, width: size, height: size }

  switch (name) {
    case 'profile':
      return (
        <svg {...p}>
          <circle cx="12" cy="8" r="3.4" />
          <path d="M4.8 19.5c0-3.9 3.2-6.2 7.2-6.2s7.2 2.3 7.2 6.2" />
        </svg>
      )
    case 'chat':
      return (
        <svg {...p}>
          <path d="M20 4.5H4v10.2h3.9V19l5.1-4.3H20z" />
        </svg>
      )
    case 'demo':
      return (
        <svg {...p}>
          <rect x="3.2" y="4.6" width="17.6" height="11.6" rx="2" />
          <path d="M10.3 8.6l4.4 2.3-4.4 2.3z" />
          <path d="M8.6 19.2h6.8" />
        </svg>
      )
    case 'history':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8.4" />
          <path d="M12 7.6v4.6l3.1 1.9" />
        </svg>
      )
    case 'weekly':
      return (
        <svg {...p}>
          <rect x="4" y="5.4" width="16" height="14.2" rx="2" />
          <path d="M4 10h16M8.6 3.6v3.2M15.4 3.6v3.2" />
        </svg>
      )
    case 'liukanshan':
      // 简笔狗头用位图；尺寸跟其它导航图标一致，object-contain 保证不变形
      return (
        <img
          src="/liukanshan.png"
          alt=""
          aria-hidden
          className="object-contain"
          style={{ width: size, height: size }}
        />
      )
    case 'settings':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="3.1" />
          <path d="M12 3.4v2.4M12 18.2v2.4M3.4 12h2.4M18.2 12h2.4M5.9 5.9l1.7 1.7M16.4 16.4l1.7 1.7M18.1 5.9l-1.7 1.7M7.6 16.4l-1.7 1.7" />
        </svg>
      )
  }
}

/** 页面最底部那行小字前面的小图标：一台设备。 */
function DeviceIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable={false}
    >
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" />
    </svg>
  )
}

function NavButton({
  item,
  active,
  onClick,
}: {
  item: NavItem
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`nav-item flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm ${
        active ? 'is-active' : ''
      }`}
    >
      <Icon name={item.key} />
      <span>{item.label}</span>
    </button>
  )
}

interface Props {
  /** 当前高亮的一级页面；二级页由调用方折算成它归属的一级页。 */
  active: ShellView
  onNavigate: (next: ShellView) => void
  /**
   * 手机端品牌栏右侧的齿轮。
   * 详情、新建这类二级页自己带了标题与返回，就不放齿轮，避免两套退出入口打架。
   */
  showMobileSettings?: boolean
  children: ReactNode
}

/**
 * 外壳：顶部一条横跨整页的品牌栏，下面左边是导航框、右边是内容大框。
 * 手机端把导航框换到底部 tab，品牌栏留在最顶。
 * 只负责布局与导航，不关心各页里面是什么。
 */
export default function Shell({
  active,
  onNavigate,
  showMobileSettings = true,
  children,
}: Props) {
  return (
    <div className="min-h-full" style={{ background: 'var(--bg)' }}>
      <SketchFilter />

      {/* 品牌栏：横跨整个页面宽度，底部一条墨线把上面和下面分开 */}
      <header
        className="sticky top-0 z-40 flex h-16 items-center px-4 sm:h-20 sm:px-6"
        style={{ background: 'var(--bg)', borderBottom: 'var(--stroke) solid var(--ink)' }}
      >
        <div className="flex items-baseline gap-3 sm:gap-4">
          {/* 品牌字用毛笔画好的位图；bottom 边就是它的基线，和右边小字自然对齐 */}
          <img src="/brand.png" alt="看山鉴" className="h-11 w-auto shrink-0 sm:h-16" />
          <p
            className="text-sm sm:text-lg"
            style={{ color: 'var(--sub)', fontFamily: BRAND_FONT }}
          >
            一叶知秋，一言鉴心
          </p>
        </div>

        {showMobileSettings && (
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="设置"
            className="sketch-btn ml-auto shrink-0 p-2 sm:hidden"
          >
            <Icon name="settings" size={18} />
          </button>
        )}
      </header>

      {/* 左栏：独立的框，从品牌线一直延伸到视口底部 */}
      <aside className="sketch-frame fixed bottom-3 left-3 top-[4.75rem] z-30 hidden w-[200px] flex-col sm:top-[5.75rem] sm:flex">
        <nav className="flex-1 px-2 pt-5" aria-label="主导航">
          <ul className="space-y-1">
            {MAIN_ITEMS.map((item) => (
              <li key={item.key}>
                <NavButton
                  item={item}
                  active={active === item.key}
                  onClick={() => onNavigate(item.key)}
                />
              </li>
            ))}
          </ul>
        </nav>

        <div className="px-2 pb-4">
          <NavButton
            item={SETTINGS_ITEM}
            active={active === 'settings'}
            onClick={() => onNavigate('settings')}
          />
        </div>
      </aside>

      {/* 右侧：一整个手绘大框，右边留出空白，不贴屏幕边 */}
      <div className="sm:pl-[236px]">
        <div className="content-shell px-3 sm:pl-0 sm:pr-6">
          <main className="sketch-box mt-3 min-h-[calc(100vh-11rem)] w-full max-w-[980px] px-4 py-5 sm:mt-4 sm:min-h-[calc(100vh-10rem)] sm:px-8 sm:py-7">
            {children}
          </main>

          {/* 大框之外：底部居中一行小字 */}
          <footer
            className="mt-4 flex items-center justify-center gap-1.5 text-[11px]"
            style={{ color: 'var(--sub)' }}
          >
            <DeviceIcon />
            <span>历史数据只存在于这台设备的浏览器中</span>
          </footer>
        </div>
      </div>

      {/* 手机端：浮起来的底部 tab，只放 5 项；当前项被圈出来 */}
      <nav
        className="sketch-frame fixed bottom-3 left-3 right-3 z-30 sm:hidden"
        aria-label="底部导航"
      >
        <div className="tabbar-shell flex items-stretch gap-1 px-1.5 pt-1.5">
          {MOBILE_ITEMS.map((item) => {
            const isActive = active === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigate(item.key)}
                aria-current={isActive ? 'page' : undefined}
                className={`tab-item flex flex-1 flex-col items-center justify-center gap-1 py-1.5 ${
                  isActive ? 'is-active' : ''
                }`}
              >
                <Icon name={item.key} size={20} />
                <span style={{ fontSize: 8, lineHeight: '10px' }}>{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
