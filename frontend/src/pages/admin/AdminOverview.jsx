import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api.js'
import Empty from '../../components/Empty.jsx'
import Panel from '../../components/Panel.jsx'
import { fmtDate } from '../../labels.js'

export default function AdminOverview({ run }) {
  const [rows, setRows] = useState([])
  const [activeClients, setActiveClients] = useState([])
  const [sort, setSort] = useState('startTime')
  const load = useCallback(async () => {
    const [occupancy, clients] = await Promise.all([
      api(`/api/classes/occupancy?sort=${sort}`),
      api('/api/users/report/most-active'),
    ])
    setRows(occupancy)
    setActiveClients(clients)
  }, [sort])
  useEffect(() => {
    run(load)
  }, [load])

  return (
    <div className="space-y-6">
      <Panel
        title="Obłożenie nadchodzących zajęć"
        aside={
          <select className="field !py-2" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="startTime">Według terminu</option>
            <option value="occupancy">Według obłożenia</option>
          </select>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="table-head">
              <tr>
                <th>Zajęcia</th>
                <th>Termin</th>
                <th>Trener</th>
                <th>Miejsca</th>
                <th>Obłożenie</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr className="table-row" key={row.classId}>
                  <td className="font-bold">{row.title}</td>
                  <td>{fmtDate(row.startTime)}</td>
                  <td>{row.trainer}</td>
                  <td>
                    {row.booked}/{row.maxCapacity}
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-lime-500"
                          style={{ width: `${Math.min(row.occupancyPct, 100)}%` }}
                        />
                      </div>
                      {row.occupancyPct}%
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty text="Brak nadchodzących zajęć." />}
        </div>
      </Panel>
      <Panel title="Najaktywniejsi klienci · ostatnie 30 dni">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="table-head">
              <tr>
                <th>Klient</th>
                <th>Odbyte treningi</th>
              </tr>
            </thead>
            <tbody>
              {activeClients.map((row) => (
                <tr className="table-row" key={row.id}>
                  <td className="font-bold">
                    {row.firstName} {row.lastName}
                  </td>
                  <td>{row.trainings30d}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!activeClients.length && <Empty text="Brak klientów spełniających kryteria raportu." />}
        </div>
      </Panel>
    </div>
  )
}
