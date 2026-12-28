import { roadLevel, roadName } from './road'

export default function RoadBadge({ speed }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-extrabold text-ink">
      <i aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: `var(--road-${roadLevel(speed)})` }} />
      {roadName(speed)}
    </span>
  )
}
