import { StatGrid } from './StatTiles.jsx'

// Szare, pulsujące zarysy treści na czas wczytywania – zamiast pustej listy albo komunikatu „brak”,
// który znika chwilę później.
const BAR = 'animate-pulse rounded-md bg-slate-200/70'
const TILE = 'rounded-2xl border border-black/5 bg-white p-5 shadow-sm'

function Loading({ className = '', children }) {
  return (
    <div role="status" aria-label="Wczytywanie…" className={className}>
      {children}
    </div>
  )
}

export function SkeletonRows({ rows = 3 }) {
  return (
    <Loading>
      {Array.from({ length: rows }, (_, index) => (
        <div className="list-row" key={index}>
          <div className="w-full space-y-2">
            <div className={`${BAR} h-4 w-1/3`} />
            <div className={`${BAR} h-3 w-1/2`} />
          </div>
          <div className={`${BAR} h-6 w-20 shrink-0`} />
        </div>
      ))}
    </Loading>
  )
}

export function SkeletonTiles({ count = 4 }) {
  return (
    <Loading>
      <StatGrid>
        {Array.from({ length: count }, (_, index) => (
          <div className={TILE} key={index}>
            <div className={`${BAR} h-3 w-24`} />
            <div className={`${BAR} mt-4 h-8 w-16`} />
            <div className={`${BAR} mt-3 h-3 w-32`} />
          </div>
        ))}
      </StatGrid>
    </Loading>
  )
}

export function SkeletonCards({ count = 3, className = 'grid gap-4 md:grid-cols-2 xl:grid-cols-3' }) {
  return (
    <Loading className={className}>
      {Array.from({ length: count }, (_, index) => (
        <div className="card" key={index}>
          <div className={`${BAR} h-6 w-24 rounded-full`} />
          <div className={`${BAR} mt-5 h-6 w-1/2`} />
          <div className={`${BAR} mt-2 h-4 w-2/3`} />
          <div className={`${BAR} mt-6 h-9 w-full`} />
        </div>
      ))}
    </Loading>
  )
}

// wersja na ciemne tło (lista najbliższych zajęć w nagłówku grafiku)
export function SkeletonLines({ rows = 3 }) {
  return (
    <Loading className="mt-2 space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <div className="h-4 animate-pulse rounded-md bg-white/10" key={index} />
      ))}
    </Loading>
  )
}
