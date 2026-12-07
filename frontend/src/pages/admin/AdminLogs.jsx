import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api.js'
import Empty from '../../components/Empty.jsx'
import Panel from '../../components/Panel.jsx'
import { auditActionLabel, fmtDate } from '../../labels.js'
import { SkeletonRows } from '../../components/Skeleton.jsx'

export default function AdminLogs({ run }) {
  const [logs, setLogs] = useState(null)
  const load = useCallback(async () => setLogs(await api('/api/audit-logs')), [])
  useEffect(() => {
    run(load)
  }, [load])

  return (
    <Panel title="Dziennik zdarzeń">
      {!logs && <SkeletonRows rows={5} />}
      {logs?.map((log) => (
        <div className="list-row" key={log.id}>
          <div>
            <b>{auditActionLabel(log.action)}</b>
            <p className="muted">
              {log.details} · {log.userFullName ?? 'system'}
            </p>
          </div>
          <span className="muted">{fmtDate(log.createdAt)}</span>
        </div>
      ))}
      {logs?.length === 0 && <Empty text="Dziennik jest pusty." />}
    </Panel>
  )
}
