import { useCallback, useEffect, useState } from 'react'
import { api, json } from '../../api.js'
import AsyncButton from '../../components/AsyncButton.jsx'
import Empty from '../../components/Empty.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import { fmtDayChip, fmtTime, money, PAYMENT_METHOD_OPTIONS } from '../../labels.js'

export default function SchedulePage({ user, run, onAuth }) {
  const [classes, setClasses] = useState([])
  const [types, setTypes] = useState([])
  const [paymentMethod, setPaymentMethod] = useState('CARD')
  const [buyingId, setBuyingId] = useState(null)
  const [myClassIds, setMyClassIds] = useState(new Set())
  const isClient = user?.role === 'CLIENT'
  const load = useCallback(async () => {
    const [classRows, typeRows, reservations] = await Promise.all([
      api('/api/classes'),
      api('/api/membership-types'),
      isClient ? api('/api/reservations/mine') : [],
    ])
    setClasses(classRows)
    setTypes(typeRows)
    setMyClassIds(new Set(reservations.filter((r) => r.status === 'CONFIRMED').map((r) => r.fitnessClassId)))
  }, [isClient])
  useEffect(() => {
    run(load)
  }, [load])
  const reserve = async (classId) => {
    const reservation = await run(
      () => api('/api/reservations', json('POST', { fitnessClassId: classId })),
      'Zapisano na zajęcia.',
    )
    // refresh free spots also after a failure (e.g. someone took the last spot in the meantime)
    await load().catch(() => {})
    return reservation
  }
  // only one purchase at a time: all "buy" buttons stay disabled until the request finishes
  const buy = async (typeId) => {
    if (buyingId !== null) return
    setBuyingId(typeId)
    try {
      await run(
        () => api('/api/memberships/purchase', json('POST', { membershipTypeId: typeId, paymentMethod })),
        'Karnet kupiony.',
      )
    } finally {
      setBuyingId(null)
    }
  }

  return (
    <>
      <section className="hero-panel">
        <div className="relative z-10 max-w-2xl">
          <span className="eyebrow text-lime">RUSZ SIĘ PO SWOJEMU</span>
          <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight text-white sm:text-6xl">
            Miejsce na
            <br />
            <span className="text-lime">Twoją formę.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-white/65">
            Dobry trening zaczyna się od planu. Zobacz najbliższe zajęcia i zarezerwuj miejsce.
          </p>
          <a href="#classes" className="button-lime mt-7 inline-flex">
            Zobacz grafik <span>↓</span>
          </a>
        </div>
        <div className="hero-orbit">
          <div className="hero-orbit-inner">
            <span>MOVE</span>
            <strong>
              YOUR
              <br />
              WAY
            </strong>
            <span>GYMFLEX · EST. 2026</span>
          </div>
        </div>
        <div className="hero-number">
          01<span> / 04</span>
        </div>
      </section>

      <section id="classes" className="mt-14">
        <SectionTitle kicker="ZNAJDŹ SWÓJ RYTM" title="Nadchodzące zajęcia" aside={`${classes.length} terminów`} />
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {classes.map((item) => (
            <article key={item.id} className="card group">
              <div className="flex items-start justify-between">
                <span className="date-chip">{fmtDayChip(item.startTime)}</span>
                <span className="text-sm font-semibold text-slate-400">{fmtTime(item.startTime)}</span>
              </div>
              <h3 className="mt-5 text-xl font-extrabold">{item.title}</h3>
              <p className="mt-1 text-sm text-slate-500">z {item.trainer}</p>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <FreeSpots item={item} />
                {isClient && myClassIds.has(item.id) ? (
                  <span className="status status-green">Jesteś zapisany</span>
                ) : isClient && item.booked >= item.maxCapacity ? (
                  <button className="button-dark !px-4 !py-2" disabled>
                    Brak miejsc
                  </button>
                ) : isClient ? (
                  <AsyncButton
                    className="button-dark !px-4 !py-2"
                    onClick={() => reserve(item.id)}
                    pendingText="Zapisywanie…"
                  >
                    Zapisz się <span>→</span>
                  </AsyncButton>
                ) : !user ? (
                  <button className="button-outline !px-4 !py-2" onClick={onAuth}>
                    Zaloguj się
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
        {!classes.length && <Empty text="Brak zaplanowanych zajęć. Wróć tu wkrótce." />}
      </section>

      <section className="mt-16">
        <SectionTitle
          kicker="WYBIERZ SWÓJ PLAN"
          title="Karnety"
          aside={
            user?.role === 'CLIENT' ? (
              <select
                aria-label="Metoda płatności"
                className="field !w-auto !py-2"
                value={paymentMethod}
                disabled={buyingId !== null}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                {PAYMENT_METHOD_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            ) : (
              'Zakup bezpośrednio w klubie'
            )
          }
        />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {types.map((type, index) => (
            <article key={type.id} className={`card ${index === 1 ? 'card-featured' : ''}`}>
              <span className={`eyebrow ${index === 1 ? 'text-lime' : 'text-slate-400'}`}>
                {type.durationDays} DNI DOSTĘPU
              </span>
              <h3 className={`mt-3 text-xl font-extrabold ${index === 1 ? 'text-white' : 'text-ink'}`}>{type.name}</h3>
              <p className={`mt-4 text-3xl font-black ${index === 1 ? 'text-lime' : ''}`}>{money(type.price)}</p>
              <p className={`mt-1 text-sm ${index === 1 ? 'text-white/50' : 'text-slate-500'}`}>jednorazowo</p>
              {user?.role === 'CLIENT' && (
                <button
                  onClick={() => buy(type.id)}
                  disabled={buyingId !== null}
                  aria-busy={buyingId === type.id || undefined}
                  className={`mt-6 w-full ${index === 1 ? 'button-lime' : 'button-outline'}`}
                >
                  {buyingId === type.id ? (
                    'Przetwarzanie płatności…'
                  ) : (
                    <>
                      Kup karnet <span>→</span>
                    </>
                  )}
                </button>
              )}
            </article>
          ))}
        </div>
      </section>
    </>
  )
}

function FreeSpots({ item }) {
  const free = Math.max(item.maxCapacity - item.booked, 0)
  if (!free) return <span className="text-sm font-semibold text-rose-600">Brak wolnych miejsc</span>
  return (
    <span className="text-sm text-slate-500">
      Wolne{' '}
      <b className="text-ink">
        {free}/{item.maxCapacity}
      </b>
    </span>
  )
}
