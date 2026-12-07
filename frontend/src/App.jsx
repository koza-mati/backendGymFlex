import { useCallback, useEffect, useState } from 'react'
import { api, getToken, SESSION_EXPIRED_EVENT, SESSION_EXPIRED_MESSAGE, setToken } from './api.js'
import SiteHeader from './components/SiteHeader.jsx'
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
  // zajęcia, na które gość chciał się zapisać – zapis kończy się po zalogowaniu
  const [pendingClass, setPendingClass] = useState(null)
  const openLogin = (classItem = null) => {
    setPendingClass(classItem)
    setAuthMode('login')
    setView('auth')
  }
  // sekcja grafiku, do której przewinąć po przejściu z konta („Kup karnet” → karnety, „Zobacz grafik” → zajęcia)
  const [scheduleAnchor, setScheduleAnchor] = useState(null)
  const goTo = (target, anchor = null) => {
    setView(target)
    setScheduleAnchor(anchor)
  }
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
      if (profile.role !== 'CLIENT') setPendingClass(null)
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

  // Wywołuje akcję API i pokazuje toast: komunikat sukcesu (jeśli podany) albo błąd.
  // Ładowanie widoku nie podaje komunikatu, więc nie zasłania tego, co już jest na ekranie.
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
    setPendingClass(null)
    setView('schedule')
    notify('success', 'Wylogowano.')
  }

  if (loading) return <div className="grid min-h-screen place-items-center bg-paper text-ink">Ładowanie GymFlex…</div>
  return (
    <div className="min-h-screen bg-paper text-ink">
      <SiteHeader user={user} view={view} onNavigate={setView} onSignIn={() => openLogin()} onSignOut={signOut} />
      <main className="mx-auto max-w-7xl px-5 py-8 lg:px-8 lg:py-12">
        {view === 'auth' && (
          <AuthPage
            mode={authMode}
            onMode={setAuthMode}
            onSuccess={refreshProfile}
            run={run}
            pendingClass={pendingClass}
          />
        )}
        {view === 'schedule' && (
          <SchedulePage
            user={user}
            run={run}
            onAuth={openLogin}
            pendingClass={pendingClass}
            onPendingHandled={() => setPendingClass(null)}
            anchor={scheduleAnchor}
            onAnchorHandled={() => setScheduleAnchor(null)}
          />
        )}
        {view === 'account' && user?.role === 'CLIENT' && <ClientAccountPage run={run} onNavigate={goTo} />}
        {view === 'trainer' && user?.role === 'TRAINER' && <TrainerPage run={run} />}
        {view === 'admin' && user?.role === 'ADMIN' && <AdminPage user={user} run={run} />}
        {view !== 'auth' && view !== 'schedule' && !user && (
          <AuthPage mode={authMode} onMode={setAuthMode} onSuccess={refreshProfile} run={run} />
        )}
      </main>
      <Toasts toasts={toasts} onDismiss={dismiss} />
      <footer className="border-t border-black/5 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-xs text-slate-500 sm:flex-row sm:justify-between lg:px-8">
          <span>© GymFlex · Dbaj o formę, po swojemu.</span>
          <a href="/swagger-ui.html" target="_blank" rel="noreferrer" className="font-semibold text-slate-700">
            Dokumentacja API
          </a>
        </div>
      </footer>
    </div>
  )
}
