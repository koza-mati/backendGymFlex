import { useCallback, useEffect, useState } from 'react'
import { api, json } from '../../api.js'
import Panel from '../../components/Panel.jsx'
import { useConfirm } from '../../components/ConfirmDialog.jsx'
import Status from '../../components/Status.jsx'
import { money, PAYMENT_STATUS_OPTIONS } from '../../labels.js'

export default function AdminPayments({ run }) {
  const [rows, setRows] = useState([])
  const confirm = useConfirm()
  const [savingId, setSavingId] = useState(null)
  const load = useCallback(async () => setRows(await api('/api/payments')), [])
  useEffect(() => {
    run(load)
  }, [load])
  const statusLabel = (status) => PAYMENT_STATUS_OPTIONS.find(([value]) => value === status)?.[1] ?? status
  const changeStatus = async (payment, status) => {
    const ok = await confirm({
      title: 'Zmienić status płatności?',
      message: `Płatność #${payment.id} (${money(payment.amount)}): ${statusLabel(payment.status)} → ${statusLabel(status)}. Karnet bez opłaconej płatności nie uprawnia do zapisów na zajęcia.`,
      confirmLabel: 'Zmień status',
    })
    if (!ok) return
    setSavingId(payment.id)
    try {
      await run(
        () => api(`/api/payments/${payment.id}/status`, json('PATCH', { status })),
        'Zmieniono status płatności.',
      ).then(load)
    } finally {
      setSavingId(null)
    }
  }

  return (
    <Panel title="Płatności">
      {rows.map((p) => (
        <div className="list-row" key={p.id}>
          <div>
            <b>{money(p.amount)}</b>
            <p className="muted">
              Płatność #{p.id} · {p.method} · karnet #{p.membershipId}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Status value={p.status} />
            <select
              aria-label="Zmień status płatności"
              className="field !w-auto !py-2"
              value={p.status}
              disabled={savingId === p.id}
              onChange={(e) => changeStatus(p, e.target.value)}
            >
              {PAYMENT_STATUS_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      ))}
    </Panel>
  )
}
