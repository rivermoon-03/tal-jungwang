import { MapPinOff, Minus, Plus } from 'lucide-react'

/** 지도 틀. 지도를 못 받으면 안내만 두고 나머지 화면은 그대로 쓸 수 있게 한다. */
export default function MapFrame({ api, label, className = '', children }) {
  const { ref, map, failed } = api
  const zoom = (d) => map?.setLevel(map.getLevel() + d, { animate: true })
  return (
    <div className={`tj-map relative overflow-hidden bg-surface-3 ${className}`}>
      <div ref={ref} role="application" aria-label={label} className="absolute inset-0" style={{ touchAction: 'none' }} />
      {failed && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 px-6 text-center text-f15 text-ink-2">
          <MapPinOff size={26} aria-hidden="true" />
          <p>지도를 불러오지 못했어요. 도착 정보는 그대로 볼 수 있어요.</p>
        </div>
      )}
      {map && (
        <div className="absolute right-3 top-3 z-10 divide-y divide-line overflow-hidden rounded-lg bg-surface shadow-md">
          <button type="button" aria-label="확대" onClick={() => zoom(-1)} className="grid h-11 w-11 place-items-center text-ink-2"><Plus size={20} aria-hidden="true" /></button>
          <button type="button" aria-label="축소" onClick={() => zoom(1)} className="grid h-11 w-11 place-items-center text-ink-2"><Minus size={20} aria-hidden="true" /></button>
        </div>
      )}
      {children}
    </div>
  )
}
