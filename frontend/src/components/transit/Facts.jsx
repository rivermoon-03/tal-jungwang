import { serviceMinutes } from './format'
import { hhmm } from './board'

/** 첫차, 막차, 횟수, 평균 간격 */
export function Facts({ times }) {
  if (times.length < 2) return null
  const m = times.map(serviceMinutes).sort((a, b) => a - b)
  const last = m.at(-1)
  const cells = [
    ['첫차', hhmm(m[0])],
    ['막차', hhmm(last)],
    ['하루', `${m.length}회`],
    ['평균 간격', `${Math.round((last - m[0]) / (m.length - 1))}분`],
  ]
  return (
    <dl className="mx-4 mb-3 grid grid-cols-4 divide-x divide-line rounded-lg border border-line tabular-nums">
      {cells.map(([k, v]) => (
        <div key={k} className="px-1 py-2 text-center">
          <dt className="text-f12 text-mute">{k}</dt>
          <dd className="text-f15 font-extrabold text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** 이번 차와 다음 차. 값은 { main, sub, soon } 이다. */
export function NextPair({ current, next, labels = ['이번 차', '다음 차'] }) {
  return (
    <div className="grid grid-cols-2 divide-x divide-line-soft border-t border-line-soft tabular-nums">
      {[[labels[0], current], [labels[1], next]].map(([label, v]) => (
        <div key={label} className="px-4 py-3">
          <p className="text-f13 text-mute">{label}</p>
          <p className={`text-f20 font-extrabold tracking-tight ${v?.soon ? 'text-imminent' : v ? 'text-ink' : 'text-mute'}`}>{v?.main ?? '없음'}</p>
          <p className="text-f13 text-mute">{v?.sub ?? ' '}</p>
        </div>
      ))}
    </div>
  )
}
