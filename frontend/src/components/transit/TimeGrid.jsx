import { serviceMinutes, upcoming } from './format'
import { hourRows } from './shuttleCalendar'

/**
 * 시간표 한 장. items: [{ time, note, tag, id }], id 는 같은 시각이 두 번 나올 때만 준다.
 * now(운행일 기준 분)를 주면 지난 시각을 흐리게, 다음 시각을 빨갛게 표시한다. onPick 을 주면 시각을 누를 수 있다.
 */
export default function TimeGrid({ items, now = null, onPick, picked, toneOf, showLast = true }) {
  const live = now != null
  const times = items.map((i) => i.time)
  const next = live ? upcoming(times, now, 1)[0]?.time : null
  const last = Math.max(...times.map(serviceMinutes))
  return (
    <div className="tabular-nums">
      {hourRows(items).map(({ hour, spans, times: list }) => {
        const isNow = live && hour === Math.floor(now / 60)
        return (
          <div key={hour} className={`flex border-t border-line-soft ${isNow ? 'bg-accent-bg' : ''}`}>
            <span className={`w-10 flex-none py-2.5 text-center text-f15 text-mute ${isNow ? '' : 'bg-surface-2'}`}>{hour % 24}</span>
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1 px-2 py-1">
              {spans.map((s) => (
                <span key={s} className="px-1.5 text-f14 font-extrabold text-accent-ink">{s}</span>
              ))}
              {list.map((x) => (
                <Time key={x.id ?? x.time} item={x} past={live && x.total < now} next={x.time === next} last={showLast && x.total === last} onPick={onPick} on={onPick != null && picked === (x.id ?? x.time)} tone={toneOf?.(x)} />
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
    <button type="button" aria-pressed={on} aria-label={item.time} onClick={() => onPick(item.id ?? item.time)} className={`${cls} ${past && !on ? 'underline decoration-line-strong underline-offset-4' : ''}`}>
      {body}
    </button>
  )
}
