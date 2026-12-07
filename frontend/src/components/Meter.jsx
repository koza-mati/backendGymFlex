// Pasek zapełnienia. Klasy kolorów są wpisane w całości, bo Tailwind nie wygeneruje klasy,
// której nazwa jest sklejana dopiero w przeglądarce.
const TONES = {
  green: 'bg-[#8dab49]',
  amber: 'bg-amber-400',
  red: 'bg-rose-500',
}

export default function Meter({ value, tone = 'green', className = 'w-24' }) {
  const width = Math.max(0, Math.min(value, 100))
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-slate-100 ${className}`} aria-hidden="true">
      <div className={`h-full rounded-full ${TONES[tone] ?? TONES.green}`} style={{ width: `${width}%` }} />
    </div>
  )
}
