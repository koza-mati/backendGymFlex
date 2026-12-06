import { useCallback, useEffect, useState } from 'react'
import { api, json } from '../../api.js'
import Panel from '../../components/Panel.jsx'
import { useConfirm } from '../../components/ConfirmDialog.jsx'
import Status from '../../components/Status.jsx'
import { money, PAYMENT_TRANSITIONS, paymentMethodLabel, statusLabel } from '../../labels.js'
import { SkeletonRows } from '../../components/Skeleton.jsx'

export default function AdminPayments({ run }) {
  const [rows, setRows] = useState(null)
  const confirm = useConfirm()
  const [savingId, setSavingId] = useState(null)
  const load = useCallback(async () => setRows(await api('/api/payments')), [])
  useEffect(() => {
    run(load)
  }, [load])
  const changeStatus = async (payment, status) => {
    const ok = await confirm({
      title: 'Zmienić status płatności?',
      message: `${payment.clientFullName}, ${payment.membershipTypeName} (${money(payment.amount)}): ${statusLabel(payment.status)} → ${statusLabel(status)}. Karnet bez opłaconej płatności nie uprawnia do zapisów na zajęcia.`,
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
      {!rows && <SkeletonRows rows={4} />}
      {rows?.map((p) => (
        <div className="list-row" key={p.id}>
          <div>
            <b>{money(p.amount)}</b>
            <p className="muted">
              {p.clientFullName} · {p.membershipTypeName} · {paymentMethodLabel(p.method)}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Status value={p.status} />
            {PAYMENT_TRANSITIONS[p.status]?.length > 0 && (
              <select
                aria-label="Zmień status płatności"
                className="field !w-auto !py-2"
                value=""
                disabled={savingId === p.id}
                onChange={(e) => changeStatus(p, e.target.value)}
              >
                <option value="" disabled>
                  Zmień na…
                </option>
                {PAYMENT_TRANSITIONS[p.status].map((value) => (
                  <option key={value} value={value}>
                    {statusLabel(value)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      ))}
    </Panel>
  )
}
