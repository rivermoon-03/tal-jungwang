import { useState } from 'react'
import { MapPin, Phone } from 'lucide-react'
import { ALL_VENUES } from '../../data/cafeteriaVenues'
import { useCafeteriaMenu } from '../../hooks/useCafeteria'
import { useSubwayToday } from '../../hooks/useTransit'
import { buildDayLabelMap, extractDayKeys, getTodayDayKey } from '../../utils/cafeteriaDays'
import Segmented from '../kit/Segmented'
import { BackBar, Column, Empty, PageBody, Section } from '../kit/layout'
import { nowMinutes } from '../transit/format'
import { MEAL_KINDS, currentMealKind, pickMeal, venueIdOf } from './mealSelect'
import { SEASON_LABEL, placeLabel, seasonOf, venueState } from './venueList'

const SEASONS = Object.entries(SEASON_LABEL).map(([value, label]) => ({ value, label }))
const DAYS = [
  ['weekday', '평일'],
  ['saturday', '토요일'],
  ['sunday', '일요일'],
]

export default function MealVenuePage({ venueId }) {
  const venue = ALL_VENUES.find((v) => v.id === venueId)
  const { today: calendar } = useSubwayToday()
  const { data: menu } = useCafeteriaMenu()
  if (!venue) return <div><BackBar title="식당, 매점" fallback="/cafeteria" /><Empty>없는 식당이에요</Empty></div>
  const state = venueState(venue, new Date(), Boolean(calendar?.is_holiday))
  const section = menu?.cafeterias?.find((s) => venueIdOf(s.name) === venueId)
  return (
    <div>
      <BackBar title="식당, 매점" fallback="/cafeteria" />
      <PageBody columns={section ? '400px minmax(0,1fr)' : 'minmax(0,560px)'}>
        <Column>
          <Section>
            <div className="px-4 pb-4 pt-4">
              <h1 className="text-f20 font-extrabold text-ink">{venue.name}</h1>
              <p className="mt-1 flex items-center gap-1.5 text-f17 font-extrabold text-accent-ink">
                <MapPin size={18} aria-hidden="true" />
                {placeLabel(venue)} {venue.room}
              </p>
              <p className={`mt-2 text-f15 font-extrabold ${state.open ? 'text-accent-ink' : 'text-mute'}`}>{state.open ? `영업 중, ${state.label}` : state.label}</p>
              {venue.menu && <p className="mt-1 text-f15 text-ink-2">{venue.menu.join(', ')}</p>}
              {venue.phone && (
                <a href={`tel:${venue.phone.replaceAll('-', '')}`} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-f15 tabular-nums text-ink underline underline-offset-4">
                  <Phone size={16} aria-hidden="true" />
                  {venue.phone}
                </a>
              )}
            </div>
          </Section>
          <Hours venue={venue} />
        </Column>
        {section && <WeekMenu section={section} menu={menu} />}
      </PageBody>
    </div>
  )
}

/** 학기 중과 방학의 요일별 영업시간 */
function Hours({ venue }) {
  const [season, setSeason] = useState(() => seasonOf(new Date()))
  const text = (day) => {
    if (venue.is24h) return '24시간'
    if (venue.biweekly && day !== 'weekday') return `격주 ${venue.biweekly[season]}`
    const slots = venue.schedule[season][day]
    if (!slots.length) return '휴무'
    return slots.map((s) => `${s.type && s.type !== '운영' ? `${s.type} ` : ''}${s.start}~${s.end}`)
  }
  return (
    <Section title="영업시간">
      <Segmented className="mx-4" label="기간" options={SEASONS} value={season} onChange={setSeason} />
      <dl className="mt-3 grid grid-cols-[72px_1fr] gap-y-2.5 px-4 pb-4 text-f15 tabular-nums">
        {DAYS.map(([key, label]) => (
          <div key={key} className="contents">
            <dt className="text-mute">{label}</dt>
            <dd className="text-ink">{[text(key)].flat().map((line) => <span key={line} className="block">{line}</span>)}</dd>
          </div>
        ))}
      </dl>
      {(venue.closedNote || venue.hoursNote) && (
        <p className="border-t border-line-soft px-4 py-3 text-f13 text-mute">{[venue.closedNote?.replaceAll('·', ', '), venue.hoursNote].filter(Boolean).join('. ')}</p>
      )}
    </Section>
  )
}

function WeekMenu({ section, menu }) {
  const [kind, setKind] = useState(() => currentMealKind(nowMinutes()))
  const keys = extractDayKeys(section, menu.week_start, menu.year)
  const labels = buildDayLabelMap(menu.week_start, menu.year, keys)
  const today = getTodayDayKey(menu.week_start, menu.year, keys)
  const kinds = MEAL_KINDS.filter((k) => keys.some((d) => pickMeal(section, k, d)))
  const active = kinds.includes(kind) ? kind : kinds[0]
  return (
    <Section title="주간 식단">
      <Segmented className="mx-4 mb-2" label="끼니" options={kinds.map((k) => ({ value: k, label: k }))} value={active} onChange={setKind} />
      <ul>
        {keys.map((d) => {
          const meal = pickMeal(section, active, d)
          const [main, ...sides] = meal?.items ?? []
          return (
            <li key={d} className={`grid grid-cols-[72px_1fr] border-t border-line-soft px-4 py-3 ${d === today ? 'bg-accent-bg' : ''}`}>
              <b className="text-f15 font-extrabold text-ink">{d === today ? '오늘' : labels[d]}</b>
              <div>
                <p className={`text-f16 ${main ? 'font-extrabold text-ink' : 'text-mute'}`}>{main ?? (meal?.closed ? '운영 안 해요' : '아직 안 올라왔어요')}</p>
                {sides.length > 0 && <p className="text-f14 text-ink-2">{sides.join(', ')}</p>}
              </div>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
