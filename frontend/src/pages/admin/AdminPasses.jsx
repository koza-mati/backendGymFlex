import { useCallback, useEffect, useState } from 'react'
import { api, json } from '../../api.js'
import AsyncButton, { usePending } from '../../components/AsyncButton.jsx'
import Field from '../../components/Field.jsx'
import Panel from '../../components/Panel.jsx'
import { useConfirm } from '../../components/ConfirmDialog.jsx'
import { money } from '../../labels.js'
import { SkeletonRows } from '../../components/Skeleton.jsx'

const blankPass = { name: '', price: '', durationDays: 30 }

export default function AdminPasses({ run }) {
  const [types, setTypes] = useState(null)
  const [form, setForm] = useState(blankPass)
  const [editingId, setEditingId] = useState(null)
  const confirm = useConfirm()
  const [saving, wrap] = usePending()
  const load = useCallback(async () => setTypes(await api('/api/membership-types')), [])
  useEffect(() => {
    run(load)
  }, [load])

  const save = wrap(async () => {
    const body = { ...form, price: Number(form.price), durationDays: Number(form.durationDays) }
    const ok = await run(
      () =>
        api(
          editingId ? `/api/membership-types/${editingId}` : '/api/membership-types',
          json(editingId ? 'PUT' : 'POST', body),
        ),
      editingId ? 'Zmieniono karnet.' : 'Dodano karnet.',
    )
    if (ok) {
      setForm(blankPass)
      setEditingId(null)
      await load()
    }
  })
  const cancelEdit = () => {
    setEditingId(null)
    setForm(blankPass)
  }
  const withdraw = async (item) => {
    const ok = await confirm({
      title: 'Wycofać typ karnetu?',
      message: `„${item.name}” zniknie z oferty i nie będzie można go kupić. Karnety już kupione pozostają ważne.`,
      confirmLabel: 'Wycofaj karnet',
    })
    if (ok)
      await run(() => api(`/api/membership-types/${item.id}`, { method: 'DELETE' }), 'Karnet wycofany.').then(load)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[0.7fr_1.3fr]">
      <Panel title={editingId ? 'Edytuj typ karnetu' : 'Dodaj typ karnetu'}>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <Field label="Nazwa" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
          <Field
            label="Cena (PLN)"
            type="number"
            min="0"
            step="0.01"
            value={form.price}
            onChange={(v) => setForm({ ...form, price: v })}
            required
          />
          <Field
            label="Ważność (dni)"
            type="number"
            min="1"
            value={form.durationDays}
            onChange={(v) => setForm({ ...form, durationDays: v })}
            required
          />
          <button className="button-lime w-full" disabled={saving} aria-busy={saving || undefined}>
            {saving ? 'Zapisywanie…' : editingId ? 'Zapisz zmiany' : 'Dodaj karnet'} <span>→</span>
          </button>
          {editingId && (
            <button type="button" className="button-outline w-full" onClick={cancelEdit}>
              Anuluj edycję
            </button>
          )}
        </form>
      </Panel>
      <Panel title="Aktualna oferta">
        {!types && <SkeletonRows />}
        {types?.map((item) => (
          <div className="list-row" key={item.id}>
            <div>
              <b className="text-ink">{item.name}</b>
              <p className="muted">
                {money(item.price)} · {item.durationDays} dni · {item.active ? 'aktywny' : 'wycofany'}
              </p>
            </div>
            {item.active && (
              <div className="flex gap-2">
                <button
                  className="button-quiet"
                  onClick={() => {
                    setEditingId(item.id)
                    setForm({ name: item.name, price: item.price, durationDays: item.durationDays })
                  }}
                >
                  Edytuj
                </button>
                <AsyncButton className="button-quiet text-rose-600" onClick={() => withdraw(item)}>
                  Wycofaj
                </AsyncButton>
              </div>
            )}
          </div>
        ))}
      </Panel>
    </div>
  )
}
