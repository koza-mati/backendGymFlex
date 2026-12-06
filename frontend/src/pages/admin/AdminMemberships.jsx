import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api.js'
import Empty from '../../components/Empty.jsx'
import Panel from '../../components/Panel.jsx'
import Status from '../../components/Status.jsx'
import { fmtDay, membershipState } from '../../labels.js'
import { SkeletonRows } from '../../components/Skeleton.jsx'

export default function AdminMemberships({ run }) {
  const [clients, setClients] = useState([])
  const [clientId, setClientId] = useState('')
  const [rows, setRows] = useState(null)

  useEffect(() => {
    run(async () => {
      const users = await api('/api/users/admin')
      setClients(users.filter((user) => user.role === 'CLIENT'))
    })
  }, [])
  const load = useCallback(
    async () => setRows(await api(`/api/memberships${clientId ? `?userId=${clientId}` : ''}`)),
    [clientId],
  )
  useEffect(() => {
    run(load)
  }, [load])

  return (
    <Panel
      title="Karnety klientów"
      aside={
        <select
          aria-label="Filtr klienta"
          className="field !w-auto !py-2"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
        >
          <option value="">Wszyscy klienci</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.firstName} {client.lastName}
            </option>
          ))}
        </select>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="table-head">
            <tr>
              <th>Klient</th>
              <th>Karnet</th>
              <th>Ważność</th>
              <th>Płatność</th>
              <th>Stan</th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((m) => {
              const state = membershipState(m)
              return (
                <tr className="table-row" key={m.membershipId}>
                  <td>
                    <b className="text-ink">{m.clientFullName}</b>
                    <p className="muted">{m.clientEmail}</p>
                  </td>
                  <td>{m.membershipTypeName}</td>
                  <td>
                    {fmtDay(m.startDate)} – {fmtDay(m.endDate)}
                  </td>
                  <td>
                    <Status value={m.paymentStatus} />
                  </td>
                  <td>
                    <span className={`status ${state.className}`}>{state.label}</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows && <SkeletonRows />}
        {rows?.length === 0 && <Empty text="Brak karnetów." />}
      </div>
      {rows && <p className="muted mt-3">Liczba karnetów: {rows.length}</p>}
    </Panel>
  )
}
