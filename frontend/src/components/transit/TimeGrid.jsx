import { departures } from './format'
import { hourRows } from './shuttleCalendar'

/**
 * 시간표 한 장. items: [{ time, note, tag }]
 * nowMin 을 주면 지난 시각을 흐리게, 다음 시각을 빨갛게 표시한다. onPick 을 주면 시각을 누를 수 있다.
 */
export default function TimeGrid({ items, nowMin = null, onPick, picked, toneOf, showLast = true }) {
  const live = nowMin != null
  const { now, next, last } = departures(items.map((i) => i.time), nowMin ?? 0)
  return (
    <div className="tabular-nums">
      {hourRows(items).map(({ hour, spans, times }) => {
        const isNow = live && hour === Math.floor(now / 60)
        return (
          <div key={hour} className={`flex border-t border-line-soft ${isNow ? 'bg-accent-bg' : ''}`}>
            <span className={`w-10 flex-none py-2.5 text-center text-f15 text-mute ${isNow ? '' : 'bg-surface-2'}`}>{hour % 24}</span>
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1 px-2 py-1">
              {spans.map((s) => (
                <span key={s} className="px-1.5 text-f14 font-extrabold text-accent-ink">{s}</span>
              ))}
              {times.map((x) => (
                <Time key={x.time} item={x} past={live && x.total < now} next={live && x.time === next} last={showLast && x.time === last} onPick={onPick} on={picked === x.time} tone={toneOf?.(x)} />
              ))}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function Time({ item, past, next, last, onPick, on, tone }) {
  const mark = last ? '막차' : item.tag
  const color = on ? 'bg-ink text-surface font-extrabold' : next ? 'text-imminent font-extrabold' : past ? 'text-mute' : (tone ?? 'text-ink')
  const body = (
    <>
      {item.time.slice(3)}
      {mark && <sub className="ml-px text-f12 font-normal">{mark}</sub>}
    </>
  )
  const cls = `inline-flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-f16 ${color}`
  if (!onPick) return <span className={cls}>{body}</span>
  return (
    <button type="button" aria-pressed={on} aria-label={item.time} onClick={() => onPick(item.time)} className={`${cls} ${past && !on ? 'underline decoration-line-strong underline-offset-4' : ''}`}>
      {body}
    </button>
  )
}
