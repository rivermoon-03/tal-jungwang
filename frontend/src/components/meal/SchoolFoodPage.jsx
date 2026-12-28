import { useState } from 'react'
import { TabBar } from '../kit/layout'
import LibraryView from './LibraryView'
import MealPage from './MealPage'
import VenuesView from './VenuesView'

const TABS = [
  { value: 'meal', label: '학식' },
  { value: 'venues', label: '식당, 매점' },
  { value: 'library', label: '도서관' },
]

export default function SchoolFoodPage() {
  const [tab, setTab] = useState('meal')
  return (
    <div>
      <h1 className="sr-only">학식</h1>
      <TabBar label="학교 시설" sticky options={TABS} value={tab} onChange={setTab} />
      {tab === 'meal' && <MealPage />}
      {tab === 'venues' && <VenuesView />}
      {tab === 'library' && <LibraryView />}
    </div>
  )
}
