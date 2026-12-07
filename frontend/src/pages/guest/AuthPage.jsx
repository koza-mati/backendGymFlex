import { useState } from 'react'
import { api, json, setToken } from '../../api.js'
import { usePending } from '../../components/AsyncButton.jsx'
import Field from '../../components/Field.jsx'
import { fmtWhen } from '../../labels.js'

export default function AuthPage({ mode, onMode, onSuccess, run, pendingClass }) {
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '' })
  const register = mode === 'register'
  const [sending, wrap] = usePending()
  const submit = wrap(async () => {
    const result = await run(
      () => api(`/api/auth/${register ? 'register' : 'login'}`, json('POST', form)),
      register ? 'Konto utworzone.' : 'Zalogowano.',
    )
    if (result?.token) {
      setToken(result.token)
      await onSuccess()
    }
  })
  return (
    <section className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-900/5 md:grid-cols-2">
      <div className="relative flex min-h-72 flex-col justify-between overflow-hidden bg-ink p-8 text-white md:p-10">
        <div className="absolute -right-16 -top-12 h-64 w-64 rounded-full border-[35px] border-lime/20" />
        <div className="relative">
          <span className="eyebrow text-lime">FORMA, KTÓRA PASUJE</span>
          <h1 className="mt-5 max-w-sm text-4xl font-black leading-tight">
            Twój trening.
            <br />
            Twoje tempo.
          </h1>
        </div>
        <p className="relative mt-10 max-w-sm text-sm leading-6 text-white/65">
          Zarezerwuj miejsce, wybierz karnet i miej swój plan treningowy zawsze pod ręką.
        </p>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
        className="space-y-4 p-8 md:p-10"
      >
        <div>
          <p className="eyebrow text-slate-400">{register ? 'DOŁĄCZ DO NAS' : 'MIŁO CIĘ WIDZIEĆ'}</p>
          <h2 className="mt-2 text-2xl font-extrabold">{register ? 'Utwórz konto' : 'Zaloguj się'}</h2>
        </div>
        {pendingClass && (
          <p className="rounded-xl bg-[#f1f5e8] px-4 py-3 text-sm text-[#52632f]">
            Po zalogowaniu zapiszemy Cię na zajęcia <b>{pendingClass.title}</b> ({fmtWhen(pendingClass.startTime)}).
          </p>
        )}
        {register && (
          <>
            <Field
              label="Imię"
              value={form.firstName}
              onChange={(value) => setForm({ ...form, firstName: value })}
              required
            />
            <Field
              label="Nazwisko"
              value={form.lastName}
              onChange={(value) => setForm({ ...form, lastName: value })}
              required
            />
          </>
        )}
        {/* przy logowaniu zwykłe pole tekstowe, żeby przeglądarka nie blokowała wysyłki swoją walidacją adresu */}
        <Field
          label="Adres e-mail"
          type={register ? 'email' : 'text'}
          inputMode="email"
          autoComplete={register ? 'email' : 'username'}
          autoCapitalize="none"
          spellCheck={false}
          value={form.email}
          onChange={(value) => setForm({ ...form, email: value })}
          required
        />
        <Field
          label="Hasło"
          type="password"
          value={form.password}
          onChange={(value) => setForm({ ...form, password: value })}
          required
          minLength={register ? 8 : undefined}
          maxLength={72}
        />
        <button className="button-lime w-full" type="submit" disabled={sending} aria-busy={sending || undefined}>
          {sending ? 'Chwileczkę…' : register ? 'Utwórz konto' : 'Zaloguj się'} <span>→</span>
        </button>
        <p className="pt-2 text-center text-sm text-slate-500">
          {register ? 'Masz już konto?' : 'Nie masz konta?'}{' '}
          <button
            type="button"
            className="font-bold text-ink underline underline-offset-4"
            onClick={() => onMode(register ? 'login' : 'register')}
          >
            {register ? 'Zaloguj się' : 'Zarejestruj się'}
          </button>
        </p>
      </form>
    </section>
  )
}
