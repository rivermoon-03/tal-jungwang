import { useRoads } from '../../hooks/useTransit'
import { linkProps } from '../../lib/nav'
import { LinkRow, Section } from '../kit/layout'
import RoadBadge from './RoadBadge'
import { ROAD_DIRECTIONS, mayuro, passMinutes } from './road'

/** 마유로 두 방향의 지금 속도. 못 받으면 자리를 비운다. */
export default function RoadSection({ directions = ROAD_DIRECTIONS, title = '도로 상황' }) {
  const { data } = useRoads()
  const rows = directions.map((d) => ({ ...d, road: mayuro(data, d.value) })).filter((d) => d.road)
  if (!rows.length) return null
  return (
    <Section title={title}>
      {rows.map(({ value, label, road }) => (
        <LinkRow
          key={value}
          as="a"
          {...linkProps(`/transit/road?dir=${value}`)}
          title={`마유로 ${label}`}
          desc={`평균 ${road.speed}km/h, 지나는 데 약 ${passMinutes(road)}분`}
          trailing={<span className="text-f14"><RoadBadge speed={road.speed} /></span>}
        />
      ))}
    </Section>
  )
}
