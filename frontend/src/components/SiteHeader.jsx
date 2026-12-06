import { useEffect, useState } from 'react'

const roleViews = {
  CLIENT: [['account', 'Moje konto']],
  TRAINER: [['trainer', 'Panel trenera']],
  ADMIN: [['admin', 'Panel admina']],
}

export default function SiteHeader({ user, view, onNavigate, onSignIn, onSignOut }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const items = [['schedule', 'Grafik'], ...(roleViews[user?.role] ?? [])]
  const go = (target) => {
    setMenuOpen(false)
    onNavigate(target)
  }
  const act = (action) => {
    setMenuOpen(false)
    action()
  }

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (event) => event.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <header className="relative z-40 border-b border-black/5 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
        <button onClick={() => go('schedule')} className="flex items-center gap-3 text-left">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-lime text-xl font-black">G</span>
          <span>
            <span className="block text-lg font-black tracking-tight">GymFlex</span>
            <span className="text-xs text-slate-500">KLUB W TWOIM RYTMIE</span>
          </span>
        </button>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Główna nawigacja">
          {items.map(([target, label]) => (
            <button
              key={target}
              className={`nav-link ${view === target ? 'nav-link-active' : ''}`}
              aria-current={view === target ? 'page' : undefined}
              onClick={() => go(target)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <span className="text-sm text-slate-600">
                {user.firstName} {user.lastName}
              </span>
              <button className="button-dark !px-4 !py-2" onClick={onSignOut}>
                Wyloguj
              </button>
            </>
          ) : (
            <button className="button-dark !px-4 !py-2" onClick={onSignIn}>
              Zaloguj
            </button>
          )}
        </div>

        <button
          type="button"
          className="menu-toggle md:hidden"
          aria-label={menuOpen ? 'Zamknij menu' : 'Otwórz menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className={`menu-icon ${menuOpen ? 'menu-icon-open' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {menuOpen && (
        <nav id="mobile-menu" className="mobile-menu md:hidden" aria-label="Menu">
          {user && (
            <p className="px-5 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              {user.firstName} {user.lastName}
            </p>
          )}
          {items.map(([target, label]) => (
            <button
              key={target}
              className={`mobile-menu-item ${view === target ? 'mobile-menu-item-active' : ''}`}
              aria-current={view === target ? 'page' : undefined}
              onClick={() => go(target)}
            >
              {label}
            </button>
          ))}
          <div className="px-5 pt-3">
            {user ? (
              <button className="button-dark w-full" onClick={() => act(onSignOut)}>
                Wyloguj
              </button>
            ) : (
              <button className="button-dark w-full" onClick={() => act(onSignIn)}>
                Zaloguj
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}
