import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import HourRows from './HourRows'

it('00시 줄을 맨 뒤에 두고 막차 표시를 00:30 에 붙인다', () => {
  const { container } = render(<HourRows times={['00:10', '00:30', '07:00', '23:50']} nowMin={23 * 60 + 55} />)
  expect([...container.querySelectorAll('b')].map((b) => b.textContent)).toEqual(['07', '23', '00'])
  expect(screen.getByText(/막차/)).toHaveTextContent('30 막차')
})
