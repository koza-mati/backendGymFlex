import { useCallback, useEffect, useState } from 'react'
import { api, json } from '../../api.js'
import AsyncButton, { usePending } from '../../components/AsyncButton.jsx'
import Empty from '../../components/Empty.jsx'
import Field from '../../components/Field.jsx'
import Panel from '../../components/Panel.jsx'
import { useConfirm } from '../../components/ConfirmDialog.jsx'
import { roleLabel, STAFF_ROLE_OPTIONS } from '../../labels.js'
import { SkeletonRows } from '../../components/Skeleton.jsx'

export default function AdminUsers({ currentUserId, run }) {
  const [users, setUsers] = useState(null)
  const load = useCallback(async () => setUsers(await api('/api/users/admin')), [])
  useEffect(() => {
    run(load)
  }, [load])
  return (
    <>
      <AdminUserForm run={run} onCreated={() => load().catch(() => {})} />
      <AdminUserList users={users} currentUserId={currentUserId} run={run} onChanged={load} />
    </>
  )
}

const blankUser = { firstName: '', lastName: '', email: '', password: '', role: 'TRAINER' }

function AdminUserForm({ run, onCreated }) {
  const [form, setForm] = useState(blankUser)
  const [saving, wrap] = usePending()
  const create = wrap(async () => {
    await run(async () => {
      await api('/api/users', json('POST', form))
      setForm(blankUser)
      onCreated()
    }, 'Utworzono konto.')
  })
  return (
    <Panel title="Załóż konto trenera lub administratora">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          create()
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="Imię" value={form.firstName} onChange={(v) => setForm({ ...form, firstName: v })} required />
        <Field label="Nazwisko" value={form.lastName} onChange={(v) => setForm({ ...form, lastName: v })} required />
        <Field
          label="E-mail"
          type="email"
          value={form.email}
          onChange={(v) => setForm({ ...form, email: v })}
          required
        />
        <Field
          label="Hasło"
          type="password"
          value={form.password}
          onChange={(v) => setForm({ ...form, password: v })}
          required
          minLength={8}
          maxLength={72}
        />
        <label className="field-label">
          Rola
          <select className="field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            {STAFF_ROLE_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button className="button-lime w-full" disabled={saving} aria-busy={saving || undefined}>
            {saving ? 'Zapisywanie…' : 'Utwórz konto'} <span>→</span>
          </button>
        </div>
      </form>
    </Panel>
  )
}

function AdminUserList({ users, currentUserId, run, onChanged }) {
  const confirm = useConfirm()
  const deactivate = async (user) => {
    const ok = await confirm({
      title: 'Dezaktywować konto?',
      message: `Logowanie na konto ${user.firstName} ${user.lastName} (${user.email}) zostanie zablokowane. Dane i historia konta zostaną zachowane.`,
      confirmLabel: 'Dezaktywuj konto',
    })
    if (ok) await run(() => api(`/api/users/${user.id}`, { method: 'DELETE' }), 'Konto dezaktywowano.').then(onChanged)
  }

  return (
    <Panel title="Konta użytkowników">
      {!users && <SkeletonRows rows={4} />}
      {users?.map((user) => (
        <div className="list-row" key={user.id}>
          <div>
            <b>
              {user.firstName} {user.lastName}
            </b>
            <p className="muted">
              {user.email} · {roleLabel(user.role)} · {user.active ? 'Aktywne' : 'Nieaktywne'}
            </p>
          </div>
          {user.id === currentUserId ? (
            <span className="muted">To Twoje konto</span>
          ) : (
            user.active && (
              <AsyncButton className="button-quiet text-rose-600" onClick={() => deactivate(user)}>
                Dezaktywuj
              </AsyncButton>
            )
          )}
        </div>
      ))}
      {users?.length === 0 && <Empty text="Brak kont użytkowników." />}
    </Panel>
  )
}
