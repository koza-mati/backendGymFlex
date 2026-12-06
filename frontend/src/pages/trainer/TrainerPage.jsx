import { useCallback, useEffect, useState } from 'react'
import { api, json } from '../../api.js'
import { usePending } from '../../components/AsyncButton.jsx'
import Empty from '../../components/Empty.jsx'
import Panel from '../../components/Panel.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import Status from '../../components/Status.jsx'
import { fmtDate } from '../../labels.js'

export default function TrainerPage({ run }) {
  const [classes, setClasses] = useState([])
  const [participants, setParticipants] = useState({})
  const load = useCallback(async () => setClasses(await api('/api/classes/mine')), [])
  useEffect(() => {
    run(load)
  }, [load])

  const fetchParticipants = async (id) => {
    const rows = await api(`/api/classes/${id}/participants`)
    setParticipants((current) => ({ ...current, [id]: rows }))
  }
  const showParticipants = (id) => run(() => fetchParticipants(id))
  // Refresh after marking without going through run(), so the confirmation message stays visible.
  const refreshParticipants = (id) => fetchParticipants(id).catch(() => {})

  const now = new Date()
  const upcoming = classes.filter((item) => new Date(item.endTime) > now)
  const past = classes.filter((item) => new Date(item.endTime) <= now).reverse()
  const renderClass = (item) => (
    <div className="border-b border-slate-100 py-4 last:border-0" key={item.id}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <b>{item.title}</b>
          <p className="muted">
            {fmtDate(item.startTime)} ·{' '}
            {new Date(item.startTime) > new Date()
              ? `zapisanych ${item.booked}/${item.maxCapacity}`
              : `${item.maxCapacity} miejsc`}
          </p>
        </div>
        <button className="button-outline !px-3 !py-2" onClick={() => showParticipants(item.id)}>
          Uczestnicy
        </button>
      </div>
      {participants[item.id] && (
        <Participants
          item={item}
          people={participants[item.id]}
          run={run}
          onMarked={() => refreshParticipants(item.id)}
        />
      )}
    </div>
  )

  return (
    <>
      <SectionTitle kicker="STREFA TRENERA" title="Twoje zajęcia" />
      <div className="mt-8 grid gap-6">
        <Panel title="Nadchodzące zajęcia">
          {upcoming.map(renderClass)}
          {!upcoming.length && <Empty text="Nie masz nadchodzących zajęć." />}
        </Panel>
        <Panel title="Minione zajęcia">
          {past.map(renderClass)}
          {!past.length && <Empty text="Brak minionych zajęć." />}
        </Panel>
      </div>
    </>
  )
}

function Participants({ item, people, run, onMarked }) {
  const started = new Date(item.startTime) <= new Date()
  const count = (status) => people.filter((person) => person.status === status).length
  if (!people.length) return <p className="muted mt-4">Brak zapisanych osób.</p>
  return (
    <div className="mt-4 space-y-2">
      <p className="muted">
        Zapisanych: {people.length}
        {started &&
          ` · obecni: ${count('ATTENDED')} · nieobecni: ${count('NO_SHOW')} · do oznaczenia: ${count('CONFIRMED')}`}
      </p>
      {people.map((person) => (
        <div className="list-row !px-0" key={person.reservationId}>
          <span className="text-sm">{person.userFullName}</span>
          <div className="flex items-center gap-2">
            <Status value={person.status} />
            {started && person.status === 'CONFIRMED' && (
              <AttendanceActions item={item} person={person} run={run} onDone={onMarked} />
            )}
          </div>
        </div>
      ))}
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
    // refresh also after an error (e.g. someone already marked it) to show the current state
    await onDone()
  })
  return (
    <div className="flex gap-2">
      <button className="button-mini" disabled={pending} onClick={() => mark('ATTENDED')}>
        Obecny
      </button>
      <button className="button-mini button-mini-muted" disabled={pending} onClick={() => mark('NO_SHOW')}>
        Nieobecny
      </button>
    </div>
  )
}
