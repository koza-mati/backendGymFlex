import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api.js'
import Empty from '../../components/Empty.jsx'
import Meter from '../../components/Meter.jsx'
import Panel from '../../components/Panel.jsx'
import StatTile, { StatGrid } from '../../components/StatTiles.jsx'
import { fmtDate, fmtPct, membershipState } from '../../labels.js'
import { SkeletonRows, SkeletonTiles } from '../../components/Skeleton.jsx'

const DAY = 24 * 60 * 60 * 1000
const HIGH = 80

// zielony poniżej 50%, żółty 50–79%, czerwony od 80%
const occupancyTone = (pct) => (pct >= HIGH ? 'red' : pct >= 50 ? 'amber' : 'green')

export default function AdminOverview({ run }) {
  const [rows, setRows] = useState([])
  const [activeClients, setActiveClients] = useState([])
  const [memberships, setMemberships] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [sort, setSort] = useState('startTime')
  const load = useCallback(async () => {
    const [occupancy, clients, allMemberships] = await Promise.all([
      api(`/api/classes/occupancy?sort=${sort}`),
      api('/api/users/report/most-active'),
      api('/api/memberships'),
    ])
    setRows(occupancy)
    setActiveClients(clients)
    setMemberships(allMemberships)
    setLoaded(true)
  }, [sort])
  useEffect(() => {
    run(load)
  }, [load])

  // Kafelki liczone z tych samych danych co raport: widok obłożenia obejmuje tylko zajęcia, które się jeszcze nie zaczęły.
  const now = Date.now()
  const activeCount = memberships.filter((m) => m.active && membershipState(m).label === 'Aktywny').length
  const weekRows = rows.filter((row) => new Date(row.startTime).getTime() <= now + 7 * DAY)
  const weekBookings = weekRows.reduce((sum, row) => sum + row.booked, 0)
  const averagePct = rows.length ? rows.reduce((sum, row) => sum + row.occupancyPct, 0) / rows.length : null
  const busyCount = rows.filter((row) => row.occupancyPct >= HIGH).length

  return (
    <div className="mt-4 space-y-6">
      {!loaded && <SkeletonTiles />}
      {loaded && (
        <StatGrid>
          <StatTile label="AKTYWNE KARNETY" value={activeCount} hint="ważne dziś i opłacone" />
          <StatTile label="REZERWACJE W TYM TYGODNIU" value={weekBookings} hint="na zajęcia w ciągu 7 dni" />
          <StatTile
            label="ŚREDNIE OBŁOŻENIE"
            value={averagePct === null ? '–' : fmtPct(averagePct)}
            hint="nadchodzących zajęć"
          />
          <StatTile
            featured={busyCount > 0}
            label={`OBŁOŻENIE ≥ ${HIGH}%`}
            value={busyCount}
            hint="zajęć prawie lub całkiem pełnych"
          />
        </StatGrid>
      )}
      <Panel
        title="Obłożenie nadchodzących zajęć"
        aside={
          <select
            aria-label="Sortowanie"
            className="field !w-auto !py-2"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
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
                      <Meter value={row.occupancyPct} tone={occupancyTone(row.occupancyPct)} />
                      <span className="whitespace-nowrap">{fmtPct(row.occupancyPct)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loaded && <SkeletonRows />}
          {loaded && !rows.length && <Empty text="Brak nadchodzących zajęć." />}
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
          {!loaded && <SkeletonRows />}
          {loaded && !activeClients.length && <Empty text="Brak klientów spełniających kryteria raportu." />}
        </div>
      </Panel>
    </div>
  )
}
