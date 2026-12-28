import { useState } from 'react'
import { ChevronRight, MapPin } from 'lucide-react'
import { useNow } from '../../hooks/useNow'
import { useSubwayToday } from '../../hooks/useTransit'
import { linkProps } from '../../lib/nav'
import Segmented from '../kit/Segmented'
import { Empty, Section } from '../kit/layout'
import { SEASON_LABEL, seasonOf, venuesByPlace } from './venueList'

const VIEWS = [
  { value: 'open', label: '영업 중' },
  { value: 'all', label: '전체' },
]

/** 교내 식당과 매점. 건물과 층으로 묶어 어디로 가야 하는지부터 보여준다. */
export default function VenuesView() {
  const now = new Date(useNow(60_000))
  const [view, setView] = useState('open')
  // 공휴일인지는 서버 달력만 안다. 시간표 응답이 함께 알려준다.
  const { today } = useSubwayToday()
  const groups = venuesByPlace(now, { onlyOpen: view === 'open', isHoliday: Boolean(today?.is_holiday) })
  const count = groups.reduce((n, g) => n + g.rows.filter((r) => r.state.open).length, 0)
  return (
    <div className="pb-6 md:mx-auto md:max-w-[1240px] md:p-5">
      <div className="bg-surface px-4 py-3 md:rounded-lg">
        <Segmented label="보기" options={VIEWS} value={view} onChange={setView} />
        <p className="pt-2.5 text-f14 text-ink-2">
          지금 <b className="font-extrabold text-ink">{count}곳</b>이 열려 있어요. {SEASON_LABEL[seasonOf(now)]} 영업시간이에요
        </p>
      </div>
      {groups.length === 0 && <Empty>지금 열린 곳이 없어요</Empty>}
      <div className="mt-2 flex flex-col gap-2 md:mt-4 md:block md:columns-2 md:gap-4">
        {groups.map((g) => (
          <Section key={g.key} className="md:mb-4 md:break-inside-avoid">
            <h2 className="flex items-center gap-2 border-b border-line bg-accent-bg px-4 py-3 text-f18 font-extrabold text-ink">
              <MapPin size={19} className="flex-none text-accent-ink" aria-hidden="true" />
              {g.building} <span className="text-accent-ink">{g.floor}</span>
            </h2>
            <ul>
              {g.rows.map(({ venue, state, hours }) => (
                <li key={venue.id} className="border-t border-line-soft first:border-t-0">
                  <a {...linkProps(`/cafeteria/${venue.id}`)} className="flex min-h-[62px] items-center gap-2 px-4 py-2.5 active:bg-surface-2 md:hover:bg-surface-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-f16 font-extrabold text-ink">{venue.name}</span>
                      <span className="block truncate text-f14 text-mute">{venue.room && <span className="mr-1.5 font-extrabold text-ink-2">{venue.room}</span>}{venue.menu?.slice(0, 3).join(', ') ?? venue.catLabel ?? venue.category}</span>
                    </span>
                    <span className="flex-none text-right tabular-nums">
                      <b className={`block text-f15 font-extrabold ${state.open ? (state.soon ? 'text-imminent' : 'text-accent-ink') : 'text-mute'}`}>{state.label}</b>
                      {hours && hours !== '24시간' && !hours.includes(',') && <span className="block text-f13 text-mute">{hours}</span>}
                    </span>
                    <ChevronRight size={16} className="flex-none text-mute-2" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        ))}
      </div>
    </div>
  )
}
