import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, json } from '../../api.js'
import AsyncButton from '../../components/AsyncButton.jsx'
import { useConfirm } from '../../components/ConfirmDialog.jsx'
import Empty from '../../components/Empty.jsx'
import Meter from '../../components/Meter.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import {
  dayIso,
  dayName,
  fmtDay,
  fmtLongDay,
  fmtTime,
  fmtWhen,
  money,
  PAYMENT_METHOD_OPTIONS,
  paymentMethodLabel,
  purchasePeriod,
  todayIso,
} from '../../labels.js'
import { SkeletonCards, SkeletonLines } from '../../components/Skeleton.jsx'

const freeSpots = (item) => Math.max(item.maxCapacity - item.booked, 0)

// Zajęcia przychodzą posortowane po starcie, więc wystarczy łączyć kolejne z tego samego dnia.
const groupByDay = (classes) =>
  classes.reduce((days, item) => {
    const key = dayIso(item.startTime)
    const last = days[days.length - 1]
    if (last?.key === key) last.items.push(item)
    else days.push({ key, start: item.startTime, items: [item] })
    return days
  }, [])

export default function SchedulePage({ user, run, onAuth, pendingClass, onPendingHandled, anchor, onAnchorHandled }) {
  const [classes, setClasses] = useState([])
  const [types, setTypes] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [trainerId, setTrainerId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('CARD')
  const [buyingId, setBuyingId] = useState(null)
  const [myClassIds, setMyClassIds] = useState(new Set())
  const [memberships, setMemberships] = useState([])
  const confirm = useConfirm()
  const isClient = user?.role === 'CLIENT'
  const load = useCallback(async () => {
    const [classRows, typeRows, reservations, membershipRows] = await Promise.all([
      api('/api/classes'),
      api('/api/membership-types'),
      isClient ? api('/api/reservations/mine') : [],
      isClient ? api('/api/memberships/mine') : [],
    ])
    setClasses(classRows)
    setTypes(typeRows)
    setMemberships(membershipRows)
    setMyClassIds(new Set(reservations.filter((r) => r.status === 'CONFIRMED').map((r) => r.fitnessClassId)))
    setLoaded(true)
  }, [isClient])
  useEffect(() => {
    run(load)
  }, [load])
  const reserve = async (classId) => {
    const reservation = await run(
      () => api('/api/reservations', json('POST', { fitnessClassId: classId })),
      'Zapisano na zajęcia.',
    )
    // odświeżamy też po błędzie – ktoś mógł w międzyczasie zająć ostatnie miejsce
    await load().catch(() => {})
    return reservation
  }

  // Gość kliknął „Zapisz się” przed zalogowaniem – po powrocie kończymy zapis na wybrane zajęcia.
  const pendingDone = useRef(false)
  useEffect(() => {
    if (!pendingClass || !loaded || pendingDone.current) return
    pendingDone.current = true
    onPendingHandled()
    if (!isClient) return
    document.getElementById(`class-${pendingClass.id}`)?.scrollIntoView({ block: 'center' })
    if (!myClassIds.has(pendingClass.id)) reserve(pendingClass.id)
  }, [pendingClass, loaded])

  // przewijamy dopiero po wczytaniu danych, wcześniej strona jest za krótka
  useEffect(() => {
    if (!anchor || !loaded) return
    document.getElementById(anchor)?.scrollIntoView({ block: 'start' })
    onAnchorHandled()
  }, [anchor, loaded])

  // Przed zakupem podsumowanie z datami liczonymi tak jak w backendzie.
  // Jeden zakup naraz: wszystkie przyciski "Kup karnet" czekają na odpowiedź.
  const buy = async (type) => {
    if (buyingId !== null) return
    const { start, end } = purchasePeriod(memberships, type.durationDays)
    const confirmed = await confirm({
      title: 'Podsumowanie zakupu',
      message:
        start === todayIso()
          ? 'Karnet zacznie działać od razu po zakupie.'
          : 'Masz jeszcze ważny karnet, więc nowy zacznie się dzień po jego końcu.',
      details: [
        ['Karnet', type.name],
        ['Cena', money(type.price)],
        ['Metoda płatności', paymentMethodLabel(paymentMethod)],
        ['Ważny', `${fmtDay(start)} – ${fmtDay(end)}`],
      ],
      confirmLabel: 'Potwierdź',
      tone: 'primary',
    })
    if (!confirmed) return
    setBuyingId(type.id)
    try {
      await run(
        () => api('/api/memberships/purchase', json('POST', { membershipTypeId: type.id, paymentMethod })),
        'Karnet kupiony.',
      )
      await load().catch(() => {})
    } finally {
      setBuyingId(null)
    }
  }

  const trainers = useMemo(() => {
    const byId = new Map(classes.map((item) => [String(item.trainerId), item.trainer]))
    return [...byId].sort((a, b) => a[1].localeCompare(b[1], 'pl'))
  }, [classes])
  const visible = trainerId ? classes.filter((item) => String(item.trainerId) === trainerId) : classes
  const days = groupByDay(visible)

  const action = (item) => {
    if (isClient && myClassIds.has(item.id)) return <span className="status status-green">Jesteś zapisany</span>
    if (!freeSpots(item)) return null
    if (isClient)
      return (
        <AsyncButton className="button-dark !px-4 !py-2" onClick={() => reserve(item.id)} pendingText="Zapisywanie…">
          Zapisz się <span>→</span>
        </AsyncButton>
      )
    if (!user)
      return (
        <button className="button-dark !px-4 !py-2" onClick={() => onAuth(item)}>
          Zapisz się <span>→</span>
        </button>
      )
    return null
  }

  return (
    <>
      <section className="hero-panel">
        <div className="relative z-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center">
          <div>
            <span className="eyebrow text-lime">RUSZ SIĘ PO SWOJEMU</span>
            <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">
              Miejsce na <span className="text-lime">Twoją formę.</span>
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-6 text-white/65 sm:text-base">
              Dobry trening zaczyna się od planu. Wybierz zajęcia z grafiku i zarezerwuj miejsce.
            </p>
          </div>
          <NextClasses items={classes.slice(0, 3)} loaded={loaded} />
        </div>
      </section>

      <section id="classes" className="mt-10">
        <SectionTitle
          kicker="ZNAJDŹ SWÓJ RYTM"
          title="Nadchodzące zajęcia"
          aside={
            <select
              aria-label="Trener"
              className="field !w-auto !py-2"
              value={trainerId}
              onChange={(e) => setTrainerId(e.target.value)}
            >
              <option value="">Wszyscy trenerzy</option>
              {trainers.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          }
        />
        <div className="mt-6 space-y-6">
          {!loaded && <SkeletonCards />}
          {days.map((day) => {
            const label = dayName(day.start)
            return (
              <div key={day.key} className="grid gap-3 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-6">
                <h2 className="flex flex-wrap items-baseline gap-x-2 text-lg font-extrabold lg:block lg:whitespace-nowrap lg:pt-4">
                  {label}
                  {label !== fmtLongDay(day.start) && (
                    <span className="block text-sm font-semibold text-slate-400">{fmtLongDay(day.start)}</span>
                  )}
                </h2>
                <div className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
                  {day.items.map((item) => (
                    <article key={item.id} id={`class-${item.id}`} className="card group scroll-mt-6">
                      <div className="flex items-start justify-between gap-3">
                        <span className="date-chip">
                          {fmtTime(item.startTime)}–{fmtTime(item.endTime)}
                        </span>
                        {freeSpots(item) === 1 && <span className="status status-amber">Ostatnie miejsce!</span>}
                      </div>
                      <h3 className="mt-4 text-xl font-extrabold">{item.title}</h3>
                      <p className="mt-1 text-sm text-slate-500">Prowadzi: {item.trainer}</p>
                      <div className="mt-4 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                        <FreeSpots item={item} />
                        {action(item)}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        {loaded && !visible.length && (
          <Empty
            text={
              trainerId ? 'Ten trener nie ma teraz zaplanowanych zajęć.' : 'Brak zaplanowanych zajęć. Wróć tu wkrótce.'
            }
          />
        )}
      </section>

      <section id="passes" className="mt-16 scroll-mt-6">
        <SectionTitle
          kicker="WYBIERZ SWÓJ PLAN"
          title="Karnety"
          aside={
            isClient ? (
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
            ) : !user ? (
              <button
                type="button"
                className="font-bold text-ink underline underline-offset-4"
                onClick={() => onAuth()}
              >
                Zaloguj się, aby kupić karnet
              </button>
            ) : (
              'Zakup bezpośrednio w klubie'
            )
          }
        />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {!loaded && <SkeletonCards className="contents" />}
          {types.map((type, index) => (
            <article key={type.id} className={`card ${index === 1 ? 'card-featured' : ''}`}>
              <span className={`eyebrow ${index === 1 ? 'text-lime' : 'text-slate-400'}`}>
                {type.durationDays} DNI DOSTĘPU
              </span>
              <h3 className={`mt-3 text-xl font-extrabold ${index === 1 ? 'text-white' : 'text-ink'}`}>{type.name}</h3>
              <p className={`mt-4 text-3xl font-black ${index === 1 ? 'text-lime' : ''}`}>{money(type.price)}</p>
              <p className={`mt-1 text-sm ${index === 1 ? 'text-white/50' : 'text-slate-500'}`}>jednorazowo</p>
              {isClient && (
                <button
                  onClick={() => buy(type)}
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

// Zamiast ozdobnego koła w nagłówku: kilka najbliższych terminów z prawdziwego grafiku.
function NextClasses({ items, loaded }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <p className="eyebrow text-lime">NAJBLIŻSZE ZAJĘCIA</p>
      {items.length ? (
        <ul className="mt-1 divide-y divide-white/10">
          {items.map((item) => {
            const free = freeSpots(item)
            return (
              <li key={item.id}>
                <a href={`#class-${item.id}`} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                  <span className="min-w-0 truncate">
                    <b className="text-white">{item.title}</b>
                    <span className="text-white/55"> · {fmtWhen(item.startTime)}</span>
                  </span>
                  <span className={`shrink-0 text-xs font-bold ${free ? 'text-lime' : 'text-rose-300'}`}>
                    {free ? `Wolne ${free}/${item.maxCapacity}` : 'Brak miejsc'}
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      ) : (
        <>{loaded ? <p className="mt-2 text-sm text-white/55">Grafik jest jeszcze pusty.</p> : <SkeletonLines />}</>
      )}
    </div>
  )
}

function FreeSpots({ item }) {
  const free = freeSpots(item)
  const filled = item.maxCapacity ? (item.booked / item.maxCapacity) * 100 : 100
  return (
    <div className="min-w-0 flex-1">
      {free ? (
        <span className="text-sm text-slate-500">
          Wolne{' '}
          <b className="text-ink">
            {free}/{item.maxCapacity}
          </b>
        </span>
      ) : (
        <span className="text-sm font-semibold text-rose-600">Brak wolnych miejsc</span>
      )}
      <Meter value={filled} tone={!free ? 'red' : free <= 2 ? 'amber' : 'green'} className="mt-2 w-full max-w-[9rem]" />
    </div>
  )
}
