import { useEffect, useRef, useState } from 'react'

export const SHEET_LOW = 48
export const SHEET_HIGH = 74

const SLOP_PX = 6
const FLICK_PX_PER_MS = 0.4
const FLICK_STALE_MS = 80

/** 손을 뗀 뒤 멈출 높이(%). 빠르게 튕기면 그 방향으로, 아니면 가까운 쪽으로 간다. speed 는 아래 방향이 양수다. */
export function settle(height, speed) {
  if (Math.abs(speed) >= FLICK_PX_PER_MS) return speed < 0 ? SHEET_HIGH : SHEET_LOW
  return height >= (SHEET_LOW + SHEET_HIGH) / 2 ? SHEET_HIGH : SHEET_LOW
}

/**
 * 홈 시트의 높이. rootRef 는 .tj-home 에, handlers 는 끌 수 있는 영역에 붙인다.
 * 끄는 동안에는 다시 그리지 않고 --sheet 값만 바꾼다.
 */
export function useSheetDrag() {
  const rootRef = useRef(null)
  const dragged = useRef(false)
  const stop = useRef(null)
  const [open, setOpen] = useState(false)

  useEffect(() => () => stop.current?.abort(), [])

  const onPointerDown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    const root = rootRef.current
    const total = root.clientHeight
    const startY = e.clientY
    const startHeight = (e.currentTarget.closest('.tj-home-sheet').clientHeight / total) * 100
    let height = startHeight
    let speed = 0
    let last = { y: e.clientY, t: e.timeStamp }
    dragged.current = false
    stop.current?.abort()
    stop.current = new AbortController()
    // 마우스가 빨리 움직이면 손잡이를 벗어나므로 window 에서 받는다.
    const { signal } = stop.current

    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      if (!dragged.current && Math.abs(ev.clientY - startY) < SLOP_PX) return
      dragged.current = true
      root.dataset.dragging = ''
      if (ev.timeStamp > last.t) speed = (ev.clientY - last.y) / (ev.timeStamp - last.t)
      last = { y: ev.clientY, t: ev.timeStamp }
      height = Math.min(SHEET_HIGH, Math.max(SHEET_LOW, startHeight - ((ev.clientY - startY) / total) * 100))
      root.style.setProperty('--sheet', height)
    }
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      stop.current.abort()
      if (!dragged.current) return
      const flick = ev.type === 'pointerup' && ev.timeStamp - last.t < FLICK_STALE_MS ? speed : 0
      const target = settle(height, flick)
      delete root.dataset.dragging
      root.style.setProperty('--sheet', target)
      setOpen(target === SHEET_HIGH)
    }
    window.addEventListener('pointermove', move, { signal })
    window.addEventListener('pointerup', end, { signal })
    window.addEventListener('pointercancel', end, { signal })
  }

  // 끌고 나서 이어지는 click 은 버린다. 키보드로 누른 click 은 detail 이 0 이다.
  const onClickCapture = (e) => {
    if (!dragged.current || e.detail === 0) return
    e.preventDefault()
    e.stopPropagation()
  }

  return {
    rootRef,
    open,
    toggle: () => setOpen((v) => !v),
    // 링크 위에서 시작하면 브라우저의 링크 끌기가 먼저 잡는다.
    handlers: { onPointerDown, onClickCapture, onDragStart: (e) => e.preventDefault() },
  }
}
