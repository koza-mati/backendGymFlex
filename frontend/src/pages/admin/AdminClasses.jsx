import { useCallback, useEffect, useState } from 'react'
import { api, json } from '../../api.js'
import AsyncButton, { usePending } from '../../components/AsyncButton.jsx'
import Empty from '../../components/Empty.jsx'
import Field from '../../components/Field.jsx'
import Panel from '../../components/Panel.jsx'
import { useConfirm } from '../../components/ConfirmDialog.jsx'
import { fmtDate } from '../../labels.js'
import { SkeletonRows } from '../../components/Skeleton.jsx'

const blankClass = { title: '', maxCapacity: 12, startTime: '', endTime: '', trainerId: '' }
const toInput = (value) => {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export default function AdminClasses({ run }) {
  const [classes, setClasses] = useState(null)
  const [trainers, setTrainers] = useState([])
  const [form, setForm] = useState(blankClass)
  const [editingId, setEditingId] = useState(null)
  const confirm = useConfirm()
  const [saving, wrap] = usePending()
  const load = useCallback(async () => {
    const [items, users] = await Promise.all([api('/api/classes'), api('/api/users/trainers')])
    setClasses(items)
    setTrainers(users)
  }, [])
  useEffect(() => {
    run(load)
  }, [load])

  const save = wrap(async () => {
    const method = editingId ? 'PUT' : 'POST'
    const body = {
      ...form,
      maxCapacity: Number(form.maxCapacity),
      trainerId: form.trainerId ? Number(form.trainerId) : null,
    }
    const ok = await run(
      () => api(editingId ? `/api/classes/${editingId}` : '/api/classes', json(method, body)),
      editingId ? 'Zmieniono zajęcia.' : 'Dodano zajęcia.',
    )
    if (ok) {
      setForm(blankClass)
      setEditingId(null)
      await load()
    }
  })
  const edit = (item) => {
    setEditingId(item.id)
    setForm({
      title: item.title,
      maxCapacity: item.maxCapacity,
      startTime: toInput(item.startTime),
      endTime: toInput(item.endTime),
      trainerId: item.trainerId,
    })
  }
  const cancelEdit = () => {
    setEditingId(null)
    setForm(blankClass)
  }
  const cancelClass = async (item) => {
    const ok = await confirm({
      title: 'Odwołać zajęcia?',
      message: `Zajęcia „${item.title}” (${fmtDate(item.startTime)}) zostaną odwołane, wszystkie rezerwacje anulowane, a zapisani klienci dostaną e-mail. Tej operacji nie można cofnąć.`,
      confirmLabel: 'Odwołaj zajęcia',
    })
    if (ok) await run(() => api(`/api/classes/${item.id}/cancel`, { method: 'POST' }), 'Zajęcia odwołane.').then(load)
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
      <Panel title={editingId ? 'Edytuj zajęcia' : 'Dodaj zajęcia'}>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <Field label="Nazwa" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required />
          <Field
            label="Limit miejsc"
            type="number"
            value={form.maxCapacity}
            onChange={(v) => setForm({ ...form, maxCapacity: v })}
            required
          />
          <label className="field-label">
            Trener
            <select
              className="field"
              value={form.trainerId}
              onChange={(e) => setForm({ ...form, trainerId: e.target.value })}
              required
            >
              <option value="">Wybierz trenera</option>
              {trainers.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.firstName} {t.lastName}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Początek"
            type="datetime-local"
            value={form.startTime}
            onChange={(v) => setForm({ ...form, startTime: v })}
            required
          />
          <Field
            label="Koniec"
            type="datetime-local"
            value={form.endTime}
            onChange={(v) => setForm({ ...form, endTime: v })}
            required
          />
          <button className="button-lime w-full" disabled={saving} aria-busy={saving || undefined}>
            {saving ? 'Zapisywanie…' : editingId ? 'Zapisz zmiany' : 'Dodaj do grafiku'} <span>→</span>
          </button>
          {editingId && (
            <button type="button" className="button-outline w-full" onClick={cancelEdit}>
              Anuluj edycję
            </button>
          )}
        </form>
      </Panel>
      <Panel title="Grafik i zarządzanie">
        {!classes && <SkeletonRows />}
        {classes?.map((item) => (
          <div key={item.id} className="list-row">
            <div>
              <b>{item.title}</b>
              <p className="muted">
                {fmtDate(item.startTime)} · {item.trainer} · zapisanych {item.booked}/{item.maxCapacity}
              </p>
            </div>
            <div className="flex gap-2">
              <button className="button-quiet" onClick={() => edit(item)}>
                Edytuj
              </button>
              <AsyncButton className="button-quiet text-rose-600" onClick={() => cancelClass(item)}>
                Odwołaj
              </AsyncButton>
            </div>
          </div>
        ))}
        {classes?.length === 0 && <Empty text="Brak zaplanowanych zajęć." />}
      </Panel>
    </div>
  )
}
