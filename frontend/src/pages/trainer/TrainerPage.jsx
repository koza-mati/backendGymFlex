import { useCallback, useEffect, useState } from 'react'
import { api, json } from '../../api.js'
import Empty from '../../components/Empty.jsx'
import Panel from '../../components/Panel.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import { fmtDate } from '../../labels.js'

export default function TrainerPage({ run }) {
  const [classes, setClasses] = useState([])
  const [participants, setParticipants] = useState({})
  const load = useCallback(async () => setClasses(await api('/api/classes/mine')), [])
  useEffect(() => {
    run(load)
  }, [load])
  const showParticipants = async (id) => {
    const rows = await run(() => api(`/api/classes/${id}/participants`))
    if (rows) setParticipants({ ...participants, [id]: rows })
  }

  return (
    <>
      <SectionTitle kicker="STREFA TRENERA" title="Twoje zajęcia" />
      <div className="mt-8">
        <Panel title="Twój grafik">
          {classes.map((item) => (
            <div className="border-b border-slate-100 py-4 last:border-0" key={item.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <b>{item.title}</b>
                  <p className="muted">
                    {fmtDate(item.startTime)} · {item.maxCapacity} miejsc
                  </p>
                </div>
                <button className="button-outline !px-3 !py-2" onClick={() => showParticipants(item.id)}>
                  Uczestnicy
                </button>
              </div>
              {participants[item.id] && (
                <div className="mt-4 space-y-2">
                  {participants[item.id].map((person) => (
                    <div className="list-row !px-0" key={person.reservationId}>
                      <span className="text-sm">{person.userFullName}</span>
                      {new Date(item.startTime) <= new Date() ? (
                        <AttendanceActions
                          item={item}
                          person={person}
                          run={run}
                          onDone={() => showParticipants(item.id)}
                        />
                      ) : (
                        <span className="muted">Zapisany</span>
                      )}
                    </div>
                  ))}
                  {!participants[item.id].length && <p className="muted">Brak zapisanych osób.</p>}
                </div>
              )}
            </div>
          ))}
          {!classes.length && <Empty text="Nie masz jeszcze zajęć w grafiku." />}
        </Panel>
      </div>
    </>
  )
}

function AttendanceActions({ item, person, run, onDone }) {
  const mark = (status) =>
    run(
      () => api(`/api/classes/${item.id}/reservations/${person.reservationId}/attendance`, json('PUT', { status })),
      'Zapisano obecność.',
    ).then(onDone)
  return (
    <div className="flex gap-2">
      <button className="button-mini" onClick={() => mark('ATTENDED')}>
        Obecny
      </button>
      <button className="button-mini button-mini-muted" onClick={() => mark('NO_SHOW')}>
        Nieobecny
      </button>
    </div>
  )
}
