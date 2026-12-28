import { Minus, Plus } from 'lucide-react'
import MapUnavailable from './MapUnavailable'

/** 지도 틀. 지도를 못 받으면 안내만 두고 나머지 화면은 그대로 쓸 수 있게 한다. */
export default function MapFrame({ api, label, className = '', zoomClass = 'top-3', children }) {
  const { ref, map, failed } = api
  const zoom = (d) => map.zoomTo(map.getZoom() + d)
  return (
    <div className={`tj-map relative overflow-hidden bg-surface-3 ${className}`}>
      <div ref={ref} role="application" aria-label={label} className="!absolute inset-0" />
      {failed && <MapUnavailable />}
      {map && (
        <div className={`absolute right-3 ${zoomClass} z-10 divide-y divide-line overflow-hidden rounded-lg bg-surface shadow-md`}>
          <button type="button" aria-label="확대" onClick={() => zoom(1)} className="grid h-11 w-11 place-items-center text-ink-2"><Plus size={20} aria-hidden="true" /></button>
          <button type="button" aria-label="축소" onClick={() => zoom(-1)} className="grid h-11 w-11 place-items-center text-ink-2"><Minus size={20} aria-hidden="true" /></button>
        </div>
      )}
      {children}
    </div>
  )
}
