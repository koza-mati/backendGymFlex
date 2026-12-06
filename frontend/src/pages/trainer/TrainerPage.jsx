import { useCallback, useEffect, useState } from 'react'
import { api, json } from '../../api.js'
import { usePending } from '../../components/AsyncButton.jsx'
import { useConfirm } from '../../components/ConfirmDialog.jsx'
import Empty from '../../components/Empty.jsx'
import Panel from '../../components/Panel.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import StatTile, { StatGrid } from '../../components/StatTiles.jsx'
import { dayIso, fmtDate, fmtPct, fmtTime, plural, pluralWord, todayIso } from '../../labels.js'
import { SkeletonRows, SkeletonTiles } from '../../components/Skeleton.jsx'

const DAY = 24 * 60 * 60 * 1000
const startOf = (item) => new Date(item.startTime).getTime()
const endOf = (item) => new Date(item.endTime).getTime()
const countStatus = (people, status) => people.filter((person) => person.status === status).length

// W panelu trenera CONFIRMED oznacza „jeszcze nie oznaczono”, a nie zielone potwierdzenie jak u klienta.
const personStatus = (status, started) => {
  if (status === 'ATTENDED') return ['Obecność', 'status-green']
  if (status === 'NO_SHOW') return ['Nieobecność', 'status-red']
  return [started ? 'Do oznaczenia' : 'Zapisany', 'status-neutral']
}

export default function TrainerPage({ run }) {
  const [classes, setClasses] = useState([])
  const [participants, setParticipants] = useState({})
  const [expanded, setExpanded] = useState({})
  const [loaded, setLoaded] = useState(false)

  // Uczestników zajęć, które już się zaczęły, pobieramy od razu – z nich liczą się frekwencja i kafelki.
  const load = useCallback(async () => {
    const rows = await api('/api/classes/mine')
    const started = rows.filter((item) => startOf(item) <= Date.now())
    const lists = await Promise.all(started.map((item) => api(`/api/classes/${item.id}/participants`)))
    setClasses(rows)
    setParticipants(Object.fromEntries(started.map((item, index) => [item.id, lists[index]])))
    setLoaded(true)
  }, [])
  useEffect(() => {
    run(load)
  }, [load])

  const fetchParticipants = async (id) => {
    const rows = await api(`/api/classes/${id}/participants`)
    setParticipants((current) => ({ ...current, [id]: rows }))
  }
  const toggle = (item, open) => {
    setExpanded((current) => ({ ...current, [item.id]: !open }))
    if (!open && !participants[item.id]) run(() => fetchParticipants(item.id))
  }
  // Odświeżenie po oznaczeniu idzie z pominięciem run(), żeby nie zgubić komunikatu o zapisaniu.
  const refreshParticipants = (id) => fetchParticipants(id).catch(() => {})

  const now = Date.now()
  const ongoing = classes.filter((item) => startOf(item) <= now && endOf(item) > now)
  const upcoming = classes.filter((item) => startOf(item) > now)
  const past = classes.filter((item) => endOf(item) <= now).reverse()

  const today = todayIso()
  const todayClasses = classes.filter((item) => dayIso(item.startTime) === today)
  const nextToday = todayClasses.find((item) => startOf(item) > now)
  const toMark = [...ongoing, ...past].reduce(
    (sum, item) => sum + countStatus(participants[item.id] ?? [], 'CONFIRMED'),
    0,
  )
  const pastPeople = past.flatMap((item) => participants[item.id] ?? [])
  const attendance = pastPeople.length ? (countStatus(pastPeople, 'ATTENDED') / pastPeople.length) * 100 : null
  const weekAhead = upcoming.filter((item) => startOf(item) <= now + 7 * DAY).length

  const renderClass = (item, open) => {
    const people = participants[item.id]
    const started = startOf(item) <= now
    const details =
      endOf(item) <= now
        ? people
          ? `obecnych ${countStatus(people, 'ATTENDED')} z ${people.length}`
          : ''
        : started
          ? `trwa do ${fmtTime(item.endTime)} · zapisanych ${item.booked}/${item.maxCapacity}`
          : `zapisanych ${item.booked}/${item.maxCapacity}`
    return (
      <div className="border-b border-slate-100 py-4 last:border-0" key={item.id}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <b>{item.title}</b>
            <p className="muted">
              {fmtDate(item.startTime)}
              {details && ` · ${details}`}
            </p>
          </div>
          <button className="button-outline !px-3 !py-2" aria-expanded={open} onClick={() => toggle(item, open)}>
            {open ? 'Zwiń listę' : 'Uczestnicy'}
          </button>
        </div>
        {open && people && (
          <Participants
            item={item}
            people={people}
            started={started}
            run={run}
            onMarked={() => refreshParticipants(item.id)}
          />
        )}
      </div>
    )
  }
  // zajęcia, które właśnie trwają, mają listę rozwiniętą od razu
  const isOpen = (item, defaultOpen = false) => expanded[item.id] ?? defaultOpen

  return (
    <>
      <SectionTitle kicker="STREFA TRENERA" title="Twoje zajęcia" />
      {!loaded && (
        <div className="mt-8">
          <SkeletonTiles />
        </div>
      )}
      {loaded && (
        <div className="mt-8">
          <StatGrid>
            <StatTile
              label="ZAJĘCIA DZIŚ"
              value={todayClasses.length}
              hint={
                !todayClasses.length
                  ? 'Dziś nie prowadzisz zajęć.'
                  : ongoing.length
                    ? `Teraz: ${ongoing[0].title}`
                    : nextToday
                      ? `Następne o ${fmtTime(nextToday.startTime)}`
                      : 'Wszystkie dzisiejsze już za Tobą.'
              }
            />
            <StatTile
              featured={toMark > 0}
              label="DO OZNACZENIA"
              value={toMark}
              hint={
                toMark
                  ? `${pluralWord(toMark, 'osoba czeka', 'osoby czekają', 'osób czeka')} na wpis obecności`
                  : 'Wszystkie obecności są wpisane.'
              }
            />
            <StatTile
              label="ŚREDNIA FREKWENCJA"
              value={attendance === null ? '–' : fmtPct(attendance)}
              hint="na minionych zajęciach"
            />
            <StatTile label="NADCHODZĄCE ZAJĘCIA" value={weekAhead} hint="w ciągu najbliższych 7 dni" />
          </StatGrid>
        </div>
      )}
      <div className="mt-6 grid gap-6">
        {ongoing.length > 0 && (
          <Panel title="Trwają teraz">{ongoing.map((item) => renderClass(item, isOpen(item, true)))}</Panel>
        )}
        <Panel title="Nadchodzące zajęcia">
          {upcoming.map((item) => renderClass(item, isOpen(item)))}
          {!loaded && <SkeletonRows />}
          {loaded && !upcoming.length && <Empty text="Nie masz nadchodzących zajęć." />}
        </Panel>
        <Panel title="Minione zajęcia">
          {past.map((item) => renderClass(item, isOpen(item)))}
          {!loaded && <SkeletonRows />}
          {loaded && !past.length && <Empty text="Brak minionych zajęć." />}
        </Panel>
      </div>
    </>
  )
}

function Participants({ item, people, started, run, onMarked }) {
  const confirm = useConfirm()
  const [pending, wrap] = usePending()
  const waiting = people.filter((person) => person.status === 'CONFIRMED')
  const markAll = wrap(async () => {
    const confirmed = await confirm({
      title: 'Oznaczyć wszystkich jako obecnych?',
      message: `Jako obecne oznaczysz: ${plural(waiting.length, 'osoba', 'osoby', 'osób')} z zajęć „${item.title}”.`,
      confirmLabel: 'Wszyscy obecni',
      tone: 'primary',
    })
    if (!confirmed) return
    await run(
      async () => {
        for (const person of waiting) {
          await api(
            `/api/classes/${item.id}/reservations/${person.reservationId}/attendance`,
            json('PUT', { status: 'ATTENDED' }),
          )
        }
      },
      `Obecność zapisana: ${plural(waiting.length, 'osoba', 'osoby', 'osób')}.`,
    )
    await onMarked()
  })

  if (!people.length) return <p className="muted mt-4">Brak zapisanych osób.</p>
  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-600">
          {started ? `Oznaczono ${people.length - waiting.length} z ${people.length}` : `Zapisanych: ${people.length}`}
        </p>
        {started && waiting.length > 0 && (
          <button className="button-outline !px-3 !py-1.5 !text-xs" disabled={pending} onClick={markAll}>
            Wszyscy obecni
          </button>
        )}
      </div>
      {people.map((person) => {
        const [label, className] = personStatus(person.status, started)
        return (
          <div className="list-row !px-0" key={person.reservationId}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">{person.userFullName}</span>
              <span className={`status ${className}`}>{label}</span>
            </div>
            {started && person.status === 'CONFIRMED' && (
              <AttendanceActions item={item} person={person} run={run} onDone={onMarked} />
            )}
          </div>
        )
      })}
    </div>
  )
}

function AttendanceActions({ item, person, run, onDone }) {
  const [pending, wrap] = usePending()
  const mark = wrap(async (status) => {
    await run(
      () => api(`/api/classes/${item.id}/reservations/${person.reservationId}/attendance`, json('PUT', { status })),
      `${status === 'ATTENDED' ? 'Obecność' : 'Nieobecność'} zapisana: ${person.userFullName}.`,
    )
    // także po błędzie (np. ktoś już oznaczył tę osobę), żeby pokazać aktualny stan
    await onDone()
  })
  return (
    <div className="flex gap-2">
      <button className="button-mini" disabled={pending} onClick={() => mark('ATTENDED')}>
        Obecny
      </button>
      <button className="button-mini button-mini-outline" disabled={pending} onClick={() => mark('NO_SHOW')}>
        Nieobecny
      </button>
    </div>
  )
}
