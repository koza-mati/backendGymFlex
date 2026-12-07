import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api.js'
import AsyncButton from '../../components/AsyncButton.jsx'
import Empty from '../../components/Empty.jsx'
import Panel from '../../components/Panel.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import StatTile, { StatGrid } from '../../components/StatTiles.jsx'
import Status from '../../components/Status.jsx'
import {
  activeMembership,
  daysBetween,
  daysLabel,
  fmtDate,
  fmtDay,
  fmtWhen,
  membershipState,
  money,
  paymentMethodLabel,
  todayIso,
} from '../../labels.js'
import { SkeletonRows, SkeletonTiles } from '../../components/Skeleton.jsx'

const DAY = 24 * 60 * 60 * 1000

export default function ClientAccountPage({ run, onNavigate }) {
  const [data, setData] = useState({ memberships: [], reservations: [], payments: [] })
  const [loaded, setLoaded] = useState(false)
  const load = useCallback(async () => {
    const [memberships, reservations, payments] = await Promise.all([
      api('/api/memberships/mine'),
      api('/api/reservations/mine'),
      api('/api/payments/mine'),
    ])
    setData({ memberships, reservations, payments })
    setLoaded(true)
  }, [])
  useEffect(() => {
    run(load)
  }, [load])
  const cancel = (reservationId) =>
    run(() => api(`/api/reservations/${reservationId}`, { method: 'DELETE' }), 'Wypisano z zajęć.').then(load)

  const now = Date.now()
  const startOf = (reservation) => new Date(reservation.startTime).getTime()
  const endOf = (reservation) => new Date(reservation.endTime).getTime()
  // zajęcia, które już trwają, zostają w „Nadchodzących” (z etykietą „Trwa”), dopóki się nie skończą
  const upcoming = data.reservations
    .filter((r) => r.status === 'CONFIRMED' && endOf(r) > now)
    .sort((a, b) => startOf(a) - startOf(b))
  const future = upcoming.filter((r) => startOf(r) > now)
  const history = data.reservations.filter((r) => !upcoming.includes(r)).sort((a, b) => startOf(b) - startOf(a))
  const attendedLastMonth = data.reservations.filter(
    (r) => r.status === 'ATTENDED' && startOf(r) <= now && startOf(r) > now - 30 * DAY,
  ).length
  const active = activeMembership(data.memberships)
  const next = future[0]
  const showSchedule = (
    <button type="button" className="button-outline !px-4 !py-2" onClick={() => onNavigate('schedule', 'classes')}>
      Zobacz grafik
    </button>
  )

  return (
    <>
      <SectionTitle kicker="TWOJE GYMFLEX" title="Moje konto" />
      {!loaded && (
        <div className="mt-8">
          <SkeletonTiles />
        </div>
      )}
      {loaded && (
        <div className="mt-8">
          <StatGrid>
            {active ? (
              <StatTile
                featured
                label="AKTYWNY KARNET"
                value={daysLabel(daysBetween(todayIso(), active.endDate) + 1)}
                hint={`${active.membershipTypeName} · ważny do ${fmtDay(active.endDate)}`}
              />
            ) : (
              <StatTile label="AKTYWNY KARNET" value="Brak" hint="Nie masz aktywnego karnetu.">
                <button
                  type="button"
                  className="button-lime !px-4 !py-2"
                  onClick={() => onNavigate('schedule', 'passes')}
                >
                  Kup karnet <span>→</span>
                </button>
              </StatTile>
            )}
            {next ? (
              <StatTile
                label="NAJBLIŻSZE ZAJĘCIA"
                value={next.className}
                hint={`${fmtWhen(next.startTime)} · ${next.trainerFullName}`}
              />
            ) : (
              <StatTile label="NAJBLIŻSZE ZAJĘCIA" value="Brak" hint="Nie masz zaplanowanych zajęć.">
                {showSchedule}
              </StatTile>
            )}
            <StatTile label="ODBYTE TRENINGI" value={attendedLastMonth} hint="w ostatnich 30 dniach" />
            <StatTile label="NADCHODZĄCE REZERWACJE" value={future.length} hint="zajęcia, na które jesteś zapisany" />
          </StatGrid>
        </div>
      )}
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
        <Panel title="Moje karnety">
          {data.memberships.map((m) => {
            const state = membershipState(m)
            return (
              <div className="list-row" key={m.membershipId}>
                <div>
                  <b>{m.membershipTypeName}</b>
                  <p className="muted">
                    {fmtDay(m.startDate)} – {fmtDay(m.endDate)}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <span className={`status ${state.className}`}>{state.label}</span>
                  <Status value={m.paymentStatus} />
                </div>
              </div>
            )
          })}
          {!loaded && <SkeletonRows rows={2} />}
          {loaded && !data.memberships.length && <Empty text="Nie masz jeszcze karnetu." />}
        </Panel>
        <Panel title="Moje rezerwacje">
          {!loaded && <SkeletonRows />}
          {loaded && (
            <>
              <h3 className="eyebrow text-slate-400">NADCHODZĄCE</h3>
              {!upcoming.length && (
                <div className="mt-3">
                  <Empty text="Nie masz nadchodzących rezerwacji.">{showSchedule}</Empty>
                </div>
              )}
              {upcoming.map((r) => (
                <ReservationRow key={r.reservationId} reservation={r}>
                  {startOf(r) <= now ? (
                    <span className="status status-amber">Trwa</span>
                  ) : (
                    <AsyncButton
                      className="button-quiet"
                      onClick={() => cancel(r.reservationId)}
                      pendingText="Wypisywanie…"
                    >
                      Wypisz
                    </AsyncButton>
                  )}
                </ReservationRow>
              ))}
              <h3 className="eyebrow mt-6 text-slate-400">HISTORIA</h3>
              {!history.length && (
                <div className="mt-3">
                  <Empty text="Nie masz jeszcze minionych ani anulowanych rezerwacji." />
                </div>
              )}
              {history.map((r) => (
                <ReservationRow key={r.reservationId} reservation={r}>
                  <Status value={r.status} />
                </ReservationRow>
              ))}
            </>
          )}
        </Panel>
      </div>
      <div className="mt-6">
        <Panel title="Historia płatności">
          {data.payments.map((p) => (
            <div className="list-row" key={p.id}>
              <div>
                <b>{money(p.amount)}</b>
                <p className="muted">
                  {p.membershipTypeName} · {paymentMethodLabel(p.method)} · {p.paidAt ? fmtDate(p.paidAt) : 'oczekuje'}
                </p>
              </div>
              <Status value={p.status} />
            </div>
          ))}
          {!loaded && <SkeletonRows rows={2} />}
          {loaded && !data.payments.length && <Empty text="Brak płatności." />}
        </Panel>
      </div>
    </>
  )
}

function ReservationRow({ reservation, children }) {
  return (
    <div className="list-row">
      <div>
        <b>{reservation.className}</b>
        <p className="muted">
          {fmtDate(reservation.startTime)} · {reservation.trainerFullName}
        </p>
      </div>
      {children}
    </div>
  )
}
