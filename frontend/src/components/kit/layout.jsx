import { useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { goBack } from '../../lib/nav'

// 모바일은 화면 끝까지 닿는 흰 면을 회색 틈으로 나누고, PC 는 둥근 면을 그리드에 놓는다.
export function Section({ title, sub, trailing, className = '', children }) {
  return (
    <section className={`bg-surface md:overflow-hidden md:rounded-lg ${className}`}>
      {title && (
        <div className="flex items-baseline gap-2 px-4 pb-2 pt-4">
          <h2 className="text-f17 font-extrabold text-ink">{title}</h2>
          {sub && <span className="min-w-0 truncate text-f13 text-mute">{sub}</span>}
          {trailing && <span className="ml-auto flex-none">{trailing}</span>}
        </div>
      )}
      {children}
    </section>
  )
}

/** 화면 본문. columns 는 PC 에서만 쓰는 grid-template-columns 다. */
export function PageBody({ columns, children }) {
  return (
    <div
      className="flex w-full flex-col gap-2 pb-6 md:mx-auto md:grid md:max-w-[1240px] md:items-start md:gap-4 md:p-5"
      style={columns ? { gridTemplateColumns: columns } : undefined}
    >
      {children}
    </div>
  )
}

export function Column({ children }) {
  return <div className="flex min-w-0 flex-col gap-2 md:gap-4">{children}</div>
}

export function BackBar({ title, fallback = '/transit' }) {
  return (
    <div className="flex-none border-b border-line bg-surface">
      <button type="button" onClick={() => goBack(fallback)} className="flex h-12 max-w-full items-center gap-1 px-2.5 text-f16 font-extrabold text-ink md:mx-auto md:w-full md:max-w-[1240px] md:px-4">
        <ChevronLeft size={21} className="flex-none" aria-hidden="true" />
        <span className="sr-only">뒤로 </span>
        <span className="truncate">{title}</span>
      </button>
    </div>
  )
}

/** 화면 위쪽의 밑줄 탭 */
export function TabBar({ label, options, value, onChange, fill = false, sticky = false }) {
  const listRef = useRef(null)
  // 고른 탭이 화면 밖에 있으면 가운데로 민다. scrollIntoView 는 바깥 스크롤까지 움직여 쓰지 않는다.
  useEffect(() => {
    const list = listRef.current
    const tab = list?.querySelector('[aria-selected="true"]')
    if (tab) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.clientWidth) / 2
  }, [value])
  return (
    <div className={`flex-none border-b border-line bg-surface ${sticky ? 'sticky top-0 z-20' : ''}`}>
      <div ref={listRef} role="tablist" aria-label={label} className={`no-scrollbar relative flex overflow-x-auto ${fill ? '' : 'px-2 md:mx-auto md:max-w-[1240px] md:px-3'}`}>
        {options.map((o) => {
          const on = o.value === value
          return (
            <button
              key={o.value}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(o.value)}
              className={`h-11 flex-none whitespace-nowrap border-b-2 px-2.5 text-f15 md:px-3 ${fill ? 'flex-1' : ''} ${on ? 'border-ink font-extrabold text-ink' : 'border-transparent text-ink-2'}`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function Chips({ label, options, value, onChange, className = '' }) {
  return (
    <div role="tablist" aria-label={label} className={`no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-3 ${className}`}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`h-10 flex-none whitespace-nowrap rounded-full border px-3.5 text-f14 ${on ? 'border-ink bg-ink font-extrabold text-surface' : 'border-line text-ink'}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** 누르면 어딘가로 가는 한 줄 */
export function LinkRow({ title, desc, trailing, as: Tag = 'button', ...rest }) {
  return (
    <Tag type={Tag === 'button' ? 'button' : undefined} className="flex min-h-[60px] w-full items-center gap-3 border-t border-line-soft px-4 py-2.5 text-left first:border-t-0 active:bg-surface-2 md:hover:bg-surface-2" {...rest}>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-f15 text-ink">{title}</span>
        {desc && <span className="block text-f13 text-mute">{desc}</span>}
      </span>
      {trailing}
      <ChevronRight size={17} className="flex-none text-mute" aria-hidden="true" />
    </Tag>
  )
}

export function Empty({ children }) {
  return <p className="px-4 py-7 text-f15 text-ink-2">{children}</p>
}
