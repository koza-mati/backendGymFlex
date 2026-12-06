import { useCallback, useEffect, useState } from 'react'
import { api, getToken, SESSION_EXPIRED_EVENT, SESSION_EXPIRED_MESSAGE, setToken } from './api.js'
import Toasts, { useToasts } from './components/Toasts.jsx'
import AdminPage from './pages/admin/AdminPage.jsx'
import ClientAccountPage from './pages/client/ClientAccountPage.jsx'
import AuthPage from './pages/guest/AuthPage.jsx'
import SchedulePage from './pages/guest/SchedulePage.jsx'
import TrainerPage from './pages/trainer/TrainerPage.jsx'

const homeView = (role) => (role === 'ADMIN' ? 'admin' : role === 'TRAINER' ? 'trainer' : 'schedule')

export default function App() {
  const [user, setUser] = useState(null)
  const [view, setView] = useState('schedule')
  const [authMode, setAuthMode] = useState('login')
  const [loading, setLoading] = useState(Boolean(getToken()))
  const { toasts, notify, dismiss } = useToasts()

  const refreshProfile = useCallback(async () => {
    if (!getToken()) {
      setLoading(false)
      return
    }
    try {
      const profile = await api('/api/auth/me')
      setUser(profile)
      setView(homeView(profile.role))
    } catch {
      setToken(null)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshProfile()
  }, [refreshProfile])

  useEffect(() => {
    const onExpired = () => {
      setUser(null)
      setAuthMode('login')
      setView('auth')
      notify('error', SESSION_EXPIRED_MESSAGE)
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
  }, [notify])

  // Runs an API action; shows the success text (if given) or the error message as a toast.
  // Loading a view passes no success text, so it never hides messages that are already visible.
  const run = async (action, success) => {
    try {
      const result = await action()
      if (success) notify('success', success)
      return result
    } catch (cause) {
      notify('error', cause.message || 'Wystąpił błąd.')
      return null
    }
  }
  const signOut = () => {
    setToken(null)
    setUser(null)
    setView('schedule')
    notify('success', 'Wylogowano.')
  }

  if (loading) return <div className="grid min-h-screen place-items-center bg-paper text-ink">Ładowanie GymFlex…</div>
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-black/5 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <button onClick={() => setView('schedule')} className="flex items-center gap-3 text-left">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-lime text-xl font-black">G</span>
            <span>
              <span className="block text-lg font-black tracking-tight">GymFlex</span>
              <span className="text-xs text-slate-500">KLUB W TWOIM RYTMIE</span>
            </span>
          </button>
          <nav className="hidden items-center gap-6 md:flex">
            <button className="nav-link" onClick={() => setView('schedule')}>
              Grafik
            </button>
            {user?.role === 'CLIENT' && (
              <button className="nav-link" onClick={() => setView('account')}>
                Moje konto
              </button>
            )}
            {user?.role === 'TRAINER' && (
              <button className="nav-link" onClick={() => setView('trainer')}>
                Panel trenera
              </button>
            )}
            {user?.role === 'ADMIN' && (
              <button className="nav-link" onClick={() => setView('admin')}>
                Panel admina
              </button>
            )}
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <span className="hidden text-sm text-slate-600 sm:block">
                  {user.firstName} {user.lastName}
                </span>
                <button className="button-dark !px-4 !py-2" onClick={signOut}>
                  Wyloguj
                </button>
              </>
            ) : (
              <button className="button-dark !px-4 !py-2" onClick={() => setView('auth')}>
                Zaloguj
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8 lg:px-8 lg:py-12">
        {view === 'auth' && <AuthPage mode={authMode} onMode={setAuthMode} onSuccess={refreshProfile} run={run} />}
        {view === 'schedule' && <SchedulePage user={user} run={run} onAuth={() => setView('auth')} />}
        {view === 'account' && user?.role === 'CLIENT' && <ClientAccountPage run={run} />}
        {view === 'trainer' && user?.role === 'TRAINER' && <TrainerPage run={run} />}
        {view === 'admin' && user?.role === 'ADMIN' && <AdminPage run={run} />}
        {view !== 'auth' && view !== 'schedule' && !user && (
          <AuthPage mode={authMode} onMode={setAuthMode} onSuccess={refreshProfile} run={run} />
        )}
      </main>
      <Toasts toasts={toasts} onDismiss={dismiss} />
      <footer className="border-t border-black/5 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-xs text-slate-500 sm:flex-row sm:justify-between lg:px-8">
          <span>© GymFlex · Dbaj o formę, po swojemu.</span>
          <a
            href="http://localhost:8081/swagger-ui.html"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-slate-700"
          >
            Dokumentacja API
          </a>
        </div>
      </footer>
    </div>
  )
}
