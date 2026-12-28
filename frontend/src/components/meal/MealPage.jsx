import { useState } from 'react'
import { ExternalLink, MapPin, RefreshCw } from 'lucide-react'
import { useCafeteriaMenu } from '../../hooks/useCafeteria'
import { useNow } from '../../hooks/useNow'
import { RESTAURANTS } from '../../data/cafeteriaVenues'
import { buildDayLabelMap, extractDayKeys, getTodayDayKey, isMenuWeekStale } from '../../utils/cafeteriaDays'
import { linkProps } from '../../lib/nav'
import { Banner, Skeleton } from '../kit/bits'
import { Section } from '../kit/layout'
import { nowMinutes } from '../transit/format'
import { MEAL_KINDS, mealStatus, pickMeal, venueIdOf } from './mealSelect'
import { placeLabel } from './venueList'

const SOURCE_URL = 'https://ibook.tukorea.ac.kr/viewer/menu02'

// 날짜 키는 "28", "1" 같은 숫자라 객체에서 꺼낸 순서로는 달이 바뀌는 주가 뒤섞인다.
const dayKeysOf = (sections, data) => extractDayKeys({ meals: sections.flatMap((s) => s.meals ?? []) }, data?.week_start, data?.year)

/** 오늘의 학식. 음식 이름이 가장 크다. */
export default function MealPage() {
  const { data, loading, error, refetch } = useCafeteriaMenu()
  useNow(60_000)
  const [picked, setPicked] = useState(null)
  const sections = data?.cafeterias ?? []
  const keys = dayKeysOf(sections, data)
  const labels = buildDayLabelMap(data?.week_start, data?.year, keys)
  const days = Object.keys(labels).length ? keys.filter((k) => labels[k]) : keys
  const today = getTodayDayKey(data?.week_start, data?.year, keys)
  const stale = isMenuWeekStale(data?.week_start, data?.year, keys)
  const day = picked ?? today ?? days[0]

  if (loading && !data) return <Skeleton className="m-4 h-72" />
  if (error && !data) {
    return (
      <div className="px-4 py-8 text-center">
        <p className="text-f16 text-ink">식단을 불러오지 못했어요</p>
        <button type="button" onClick={refetch} className="mx-auto mt-3 flex h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-f15 font-extrabold text-ink">
          <RefreshCw size={16} aria-hidden="true" />
          다시 시도
        </button>
      </div>
    )
  }
  return (
    <div className="pb-6 md:mx-auto md:max-w-[1240px] md:p-5">
      <div role="tablist" aria-label="날짜" className="flex bg-surface px-2 md:rounded-t-lg">
        {days.map((k) => {
          const [num, wd] = (labels[k] ?? `${k}일()`).replace('일', '').replace(')', '').split('(')
          const on = k === day
          return (
            <button key={k} type="button" role="tab" aria-selected={on} onClick={() => setPicked(k)} className={`flex h-[58px] flex-1 flex-col items-center justify-center border-b-2 ${on ? 'border-ink text-ink' : 'border-transparent text-ink-2'}`}>
              <span className="text-f13">{k === today ? '오늘' : wd}</span>
              <b className={`text-f17 tabular-nums ${on ? 'font-extrabold' : 'font-normal'}`}>{num}</b>
            </button>
          )
        })}
      </div>
      {stale && (
        <div className="px-4 pt-3 md:px-0">
          <Banner kind="warn" title="지난 식단이에요">이번 주 식단이 아직 안 올라왔어요.</Banner>
        </div>
      )}
      <div className="mt-2 flex flex-col gap-2 md:mt-4 md:grid md:grid-cols-2 md:items-start md:gap-4">
        {sections.map((s) => (
          <Hall key={s.name} section={s} day={day} isToday={day === today} />
        ))}
      </div>
      <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="mx-4 mt-3 inline-flex min-h-11 items-center gap-1 text-f14 text-ink-2 underline underline-offset-4 md:mx-0">
        학교 식단표 원문
        <ExternalLink size={14} aria-hidden="true" />
      </a>
    </div>
  )
}

function Hall({ section, day, isToday }) {
  const venue = RESTAURANTS.find((v) => v.id === venueIdOf(section.name))
  const meals = MEAL_KINDS.map((kind) => ({ kind, meal: pickMeal(section, kind, day) })).filter((m) => m.meal)
  const allClosed = meals.length > 0 && meals.every((m) => m.meal.closed)
  return (
    <Section>
      <div className="flex items-start gap-3 px-4 pb-2 pt-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-f18 font-extrabold text-ink">{venue?.name ?? section.name}</h2>
          {venue && (
            <p className="flex items-center gap-1 text-f15 font-extrabold text-accent-ink">
              <MapPin size={15} aria-hidden="true" />
              {placeLabel(venue)}
            </p>
          )}
        </div>
        {venue && <a {...linkProps(`/cafeteria/${venue.id}`)} className="flex min-h-11 items-center text-f14 text-ink-2">이번 주 식단</a>}
      </div>
      {allClosed ? (
        <p className="border-t border-line-soft px-4 py-5 text-f15 text-ink-2">이날은 쉬어요</p>
      ) : (
        meals.map(({ kind, meal }) => <Meal key={kind} kind={kind} meal={meal} isToday={isToday} />)
      )}
    </Section>
  )
}

function Meal({ kind, meal, isToday }) {
  const status = isToday && !meal.closed && meal.items.length ? mealStatus(meal.time, nowMinutes(), true) : null
  const live = status && status.kind !== 'closed'
  const [main, ...sides] = meal.items
  return (
    <div className="grid grid-cols-[52px_1fr] gap-x-2 border-t border-line-soft px-4 py-3">
      <span className={`pt-0.5 text-f15 ${live ? 'font-extrabold text-accent-ink' : 'text-ink-2'}`}>{kind}</span>
      <div className="min-w-0">
        <p className={`text-f17 leading-snug ${main ? 'font-extrabold text-ink' : 'text-mute'}`}>{main ?? (meal.closed ? '운영 안 해요' : '아직 안 올라왔어요')}</p>
        {sides.length > 0 && <p className="mt-0.5 text-f15 leading-relaxed text-ink-2">{sides.join(', ')}</p>}
        {meal.time && !meal.closed && (
          <p className="mt-1 text-f13 tabular-nums text-mute">
            {meal.time}
            {status && <span className={`ml-2 font-extrabold ${status.kind === 'open' ? 'text-accent-ink' : status.kind === 'soon' ? 'text-imminent' : 'text-mute'}`}>{status.text}</span>}
          </p>
        )}
      </div>
    </div>
  )
}
