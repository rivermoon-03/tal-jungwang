import { lazy, Suspense, useCallback } from 'react'
import { ChevronRight } from 'lucide-react'
import useAppStore from '../../stores/useAppStore'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { linkProps, navigate } from '../../lib/nav'
import { DEFAULT_STOP, PLACES, getStop, placeOf } from '../../data/stops'
import MapBoundary from '../map/MapBoundary'
import { AcrossButton, StopHead, StopRows } from '../transit/StopCard'
import TodayBrief from './TodayBrief'
import { SHEET_HIGH, SHEET_LOW, useSheetDrag } from './useSheetDrag'

const StopMap = lazy(() => import('../map/StopMap'))

/** 홈은 지도에서 정류장을 고르는 화면이다. 지도에는 정류장과 마유로 교통만 올린다. */
export default function HomePage() {
  const isDesktop = useIsDesktop()
  const saved = useAppStore((s) => s.selectedStop)
  const setSelected = useAppStore((s) => s.setSelectedStop)
  const { rootRef, open, toggle, handlers } = useSheetDrag()
  const stop = getStop(saved) ?? getStop(DEFAULT_STOP)
  const select = useCallback((id) => setSelected(id), [setSelected])

  const pickPlace = (place) => {
    const target = place.stops.map(getStop).find((s) => s.lat)
    if (target) select(target.id)
    if (place.name === '서울') navigate(`/transit?place=${encodeURIComponent(place.name)}`)
  }

  const places = (
    <div role="group" aria-label="장소" className="no-scrollbar absolute inset-x-0 top-0 z-10 flex gap-1.5 overflow-x-auto px-3 py-2.5 md:right-16">
      {PLACES.map((p) => {
        const on = p.name === placeOf(stop.id)
        return (
          <button key={p.name} type="button" aria-pressed={on} onClick={() => pickPlace(p)} className={`h-10 flex-none whitespace-nowrap rounded-full px-3.5 text-f14 shadow-md ${on ? 'bg-ink font-extrabold text-surface' : 'bg-surface text-ink'}`}>
            {p.name}
          </button>
        )
      })}
    </div>
  )

  const map = (
    <MapBoundary className="min-h-0 flex-1" overlay={places}>
      <Suspense fallback={<div className="min-h-0 flex-1 bg-surface-3" />}>
        <StopMap selected={stop.id} onSelect={select} className="min-h-0 flex-1">
          {places}
        </StopMap>
      </Suspense>
    </MapBoundary>
  )

  const head = (
    <StopHead
      stop={stop}
      trailing={
        <a {...linkProps(`/transit/stop/${stop.id}`)} className="flex h-11 flex-none items-center gap-0.5 text-f14 text-ink-2">
          시간표
          <ChevronRight size={16} aria-hidden="true" />
        </a>
      }
    />
  )
  const body = (
    <>
      <AcrossButton stop={stop} onPick={select} />
      <StopRows key={stop.id} stop={stop} />
      <TodayBrief />
    </>
  )

  if (isDesktop) {
    return (
      <div className="absolute inset-0 flex">
        <h1 className="sr-only">정류장 지도</h1>
        <div className="w-[400px] flex-none overflow-y-auto border-r border-line bg-surface">
          {head}
          {body}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">{map}</div>
      </div>
    )
  }
  return (
    <div ref={rootRef} className="tj-home absolute inset-0" style={{ '--sheet': open ? SHEET_HIGH : SHEET_LOW }}>
      <h1 className="sr-only">정류장 지도</h1>
      <div className="tj-home-map absolute inset-x-0 top-0 flex flex-col">{map}</div>
      <div className="tj-home-sheet absolute inset-x-0 bottom-0 z-10 overflow-y-auto rounded-t-2xl bg-surface shadow-[0_-2px_12px_rgb(0_0_0/.14)]">
        <button type="button" aria-expanded={open} aria-label={open ? '목록 접기' : '목록 펼치기'} onClick={toggle} {...handlers} className="sticky top-0 z-10 grid h-6 w-full cursor-grab touch-none place-items-center bg-surface active:cursor-grabbing">
          <span className="h-1 w-9 rounded-full bg-line-strong" aria-hidden="true" />
        </button>
        <div {...handlers} className="-mt-3 touch-none select-none">{head}</div>
        {body}
      </div>
    </div>
  )
}
