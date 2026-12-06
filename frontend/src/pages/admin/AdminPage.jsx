import { useState } from 'react'
import SectionTitle from '../../components/SectionTitle.jsx'
import { ADMIN_TABS } from '../../labels.js'
import AdminClasses from './AdminClasses.jsx'
import AdminLogs from './AdminLogs.jsx'
import AdminMemberships from './AdminMemberships.jsx'
import AdminOverview from './AdminOverview.jsx'
import AdminPasses from './AdminPasses.jsx'
import AdminPayments from './AdminPayments.jsx'
import AdminUsers from './AdminUsers.jsx'

export default function AdminPage({ user, run }) {
  const [tab, setTab] = useState('overview')
  return (
    <>
      <SectionTitle kicker="CENTRUM ZARZĄDZANIA" title="Panel administratora" />
      <div className="mt-7 flex gap-2 overflow-x-auto pb-2">
        {ADMIN_TABS.map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className={`tab-button ${tab === key ? 'tab-active' : ''}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'overview' && <AdminOverview run={run} />}
      {tab === 'classes' && <AdminClasses run={run} />}
      {tab === 'passes' && <AdminPasses run={run} />}
      {tab === 'memberships' && <AdminMemberships run={run} />}
      {tab === 'users' && <AdminUsers currentUserId={user?.id} run={run} />}
      {tab === 'payments' && <AdminPayments run={run} />}
      {tab === 'logs' && <AdminLogs run={run} />}
    </>
  )
}
