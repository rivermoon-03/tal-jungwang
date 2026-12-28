/** 마감까지 남은 날. 사흘 안이면 빨갛게 */
export default function DdayBadge({ days }) {
  if (days == null) return null
  return (
    <span className={`flex-none rounded px-1.5 py-0.5 text-f13 font-extrabold tabular-nums ${days <= 3 ? 'bg-imminent-bg text-imminent' : 'bg-surface-3 text-ink-2'}`}>
      {days === 0 ? '오늘 마감' : `D-${days}`}
    </span>
  )
}
