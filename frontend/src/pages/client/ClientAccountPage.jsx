import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api.js'
import AsyncButton from '../../components/AsyncButton.jsx'
import Empty from '../../components/Empty.jsx'
import Panel from '../../components/Panel.jsx'
import SectionTitle from '../../components/SectionTitle.jsx'
import Status from '../../components/Status.jsx'
import { fmtDate, fmtDay, money, paymentMethodLabel } from '../../labels.js'

export default function ClientAccountPage({ run }) {
  const [data, setData] = useState({ memberships: [], reservations: [], payments: [] })
  const load = useCallback(async () => {
    const [memberships, reservations, payments] = await Promise.all([
      api('/api/memberships/mine'),
      api('/api/reservations/mine'),
      api('/api/payments/mine'),
    ])
    setData({ memberships, reservations, payments })
  }, [])
  useEffect(() => {
    run(load)
  }, [load])
  const cancel = (reservationId) =>
    run(() => api(`/api/reservations/${reservationId}`, { method: 'DELETE' }), 'Wypisano z zajęć.').then(load)

  return (
    <>
      <SectionTitle kicker="TWOJE GYMFLEX" title="Moje konto" />
      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Panel title="Moje karnety">
          {data.memberships.map((m) => (
            <div className="list-row" key={m.membershipId}>
              <div>
                <b>{m.membershipTypeName}</b>
                <p className="muted">
                  {fmtDay(m.startDate)} – {fmtDay(m.endDate)}
                </p>
              </div>
              <Status value={m.paymentStatus} />
            </div>
          ))}
          {!data.memberships.length && <Empty text="Nie masz jeszcze karnetu." />}
        </Panel>
        <Panel title="Moje rezerwacje">
          {data.reservations.map((r) => (
            <div className="list-row" key={r.reservationId}>
              <div>
                <b>{r.className}</b>
                <p className="muted">
                  {fmtDate(r.startTime)} · {r.trainerFullName}
                </p>
              </div>
              {r.status === 'CONFIRMED' && new Date(r.startTime) > new Date() ? (
                <AsyncButton
                  className="button-quiet"
                  onClick={() => cancel(r.reservationId)}
                  pendingText="Wypisywanie…"
                >
                  Wypisz
                </AsyncButton>
              ) : (
                <Status value={r.status} />
              )}
            </div>
          ))}
          {!data.reservations.length && <Empty text="Nie masz nadchodzących rezerwacji." />}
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
          {!data.payments.length && <Empty text="Brak płatności." />}
        </Panel>
      </div>
    </>
  )
}
