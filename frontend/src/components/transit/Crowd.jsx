import { CROWDED } from './board'

const TONE = ['', 'bg-accent-bg text-accent-ink', 'bg-surface-3 text-ink-2', 'bg-imminent-bg text-imminent', 'bg-imminent-bg text-imminent']

export default function Crowd({ level }) {
  if (!level) return null
  return <span className={`whitespace-nowrap rounded px-1.5 py-px text-f12 font-extrabold ${TONE[level]}`}>{CROWDED[level]}</span>
}
