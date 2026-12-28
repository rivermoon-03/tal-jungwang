import { MapPinOff } from 'lucide-react'

export default function MapUnavailable() {
  return (
    <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 px-6 text-center text-f15 text-ink-2">
      <MapPinOff size={26} aria-hidden="true" />
      <p>지도를 불러오지 못했어요. 도착 정보는 그대로 볼 수 있어요.</p>
    </div>
  )
}
