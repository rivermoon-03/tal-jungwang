import { ChevronRight } from 'lucide-react'
import { linkProps, navigate } from '../../lib/nav'
import useAppStore from '../../stores/useAppStore'
import { PLACES, getStop, placeOf } from '../../data/stops'
import { Section, TabBar } from '../kit/layout'
import RoadSection from './RoadSection'
import { StopHead, StopRows } from './StopCard'

const ROAD_PLACES = ['한국공학대', '이마트', '정왕역']

/** 교통은 장소마다 정류장을 번호별로 모두 펼쳐 본다. */
export default function TransitPage({ place: wanted }) {
  const saved = useAppStore((s) => s.selectedStop)
  const place = PLACES.find((p) => p.name === wanted) ?? PLACES.find((p) => p.name === placeOf(saved))
  return (
    <div>
      <h1 className="sr-only">교통</h1>
      <TabBar
        label="장소"
        sticky
        options={PLACES.map((p) => ({ value: p.name, label: p.name }))}
        value={place.name}
        onChange={(name) => navigate(`/transit?place=${encodeURIComponent(name)}`, { replace: true })}
      />
      <div className="flex flex-col gap-2 pb-6 md:mx-auto md:max-w-[1240px] md:gap-4 md:p-5">
        <div className={`flex flex-col gap-2 md:grid md:items-start md:gap-4 ${place.stops.length % 3 === 0 || place.stops.length > 4 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          {place.stops.map((id) => {
            const stop = getStop(id)
            return (
              <Section key={id}>
                <StopHead stop={stop} trailing={<TimetableLink stop={stop} />} />
                <StopRows stop={stop} limit={place.stops.length > 1 ? 4 : undefined} />
              </Section>
            )
          })}
        </div>
        {ROAD_PLACES.includes(place.name) && <RoadSection />}
      </div>
    </div>
  )
}

function TimetableLink({ stop }) {
  if (stop.kind !== 'bus') return null
  return (
    <a {...linkProps(`/transit/stop/${stop.id}`)} className="flex h-11 flex-none items-center gap-0.5 text-f14 text-ink-2">
      시간표
      <ChevronRight size={16} aria-hidden="true" />
    </a>
  )
}
