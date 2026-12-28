import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SHEET_HIGH, SHEET_LOW, settle, useSheetDrag } from './useSheetDrag'

describe('settle', () => {
  it('천천히 놓으면 가까운 높이로 간다', () => {
    expect(settle(60, 0)).toBe(SHEET_LOW)
    expect(settle(62, 0)).toBe(SHEET_HIGH)
  })

  it('튕기면 위치와 관계없이 그 방향으로 간다', () => {
    expect(settle(50, -1)).toBe(SHEET_HIGH)
    expect(settle(72, 1)).toBe(SHEET_LOW)
  })
})

function Sheet({ onLink }) {
  const { rootRef, open, toggle, handlers } = useSheetDrag()
  return (
    <div ref={rootRef} data-testid="root" style={{ '--sheet': open ? SHEET_HIGH : SHEET_LOW }}>
      <div className="tj-home-sheet" data-testid="sheet">
        <button type="button" aria-expanded={open} onClick={toggle} {...handlers}>손잡이</button>
        <div {...handlers}><button type="button" onClick={onLink}>시간표</button></div>
      </div>
    </div>
  )
}

// jsdom 은 PointerEvent 의 좌표와 배치를 계산하지 않는다.
const pointer = (target, type, y) => {
  const e = new MouseEvent(type, { bubbles: true, button: 0, clientY: y })
  Object.defineProperties(e, { isPrimary: { value: true }, pointerId: { value: 1 } })
  fireEvent(target, e)
}
function setup(onLink) {
  render(<Sheet onLink={onLink} />)
  Object.defineProperty(screen.getByTestId('root'), 'clientHeight', { value: 1000 })
  Object.defineProperty(screen.getByTestId('sheet'), 'clientHeight', { value: 480 })
  return { handle: screen.getByText('손잡이'), root: screen.getByTestId('root') }
}

describe('useSheetDrag', () => {
  it('끄는 만큼 높이가 따라오고, 놓은 뒤의 click 은 다시 접지 않는다', () => {
    const { handle, root } = setup()
    pointer(handle, 'pointerdown', 500)
    pointer(window, 'pointermove', 400)
    expect(Number(root.style.getPropertyValue('--sheet'))).toBeCloseTo(58)
    expect(root.dataset.dragging).toBe('')
    pointer(window, 'pointermove', 100)
    expect(Number(root.style.getPropertyValue('--sheet'))).toBe(SHEET_HIGH)
    pointer(window, 'pointerup', 100)
    fireEvent.click(handle, { detail: 1 })
    expect(handle).toHaveAttribute('aria-expanded', 'true')
    expect(root.dataset.dragging).toBeUndefined()
  })

  it('손잡이를 누르거나 키보드로 누르면 여닫는다', () => {
    const { handle } = setup()
    pointer(handle, 'pointerdown', 500)
    pointer(window, 'pointermove', 503)
    pointer(window, 'pointerup', 503)
    fireEvent.click(handle, { detail: 1 })
    expect(handle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(handle, { detail: 0 })
    expect(handle).toHaveAttribute('aria-expanded', 'false')
  })

  it('이름 줄의 버튼은 누르면 동작하고 끌면 동작하지 않는다', () => {
    const onLink = vi.fn()
    setup(onLink)
    const link = screen.getByText('시간표')
    pointer(link, 'pointerdown', 500)
    pointer(window, 'pointerup', 500)
    fireEvent.click(link, { detail: 1 })
    expect(onLink).toHaveBeenCalledTimes(1)
    pointer(link, 'pointerdown', 500)
    pointer(window, 'pointermove', 450)
    pointer(window, 'pointerup', 450)
    fireEvent.click(link, { detail: 1 })
    expect(onLink).toHaveBeenCalledTimes(1)
  })
})
