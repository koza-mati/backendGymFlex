import { useCallback, useRef, useState } from 'react'

const LIFETIME = { success: 4000, error: 7000 }
const MAX_TOASTS = 4

// Komunikaty w prawym dolnym rogu ekranu (nie zasłaniają nagłówka z imieniem i przyciskiem Wyloguj),
// widoczne niezależnie od przewinięcia; same znikają po kilku sekundach.
export function useToasts() {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(1)
  const dismiss = useCallback((id) => setToasts((current) => current.filter((toast) => toast.id !== id)), [])
  const notify = useCallback(
    (type, text) => {
      const id = nextId.current++
      setToasts((current) => [...current.filter((toast) => toast.text !== text), { id, type, text }].slice(-MAX_TOASTS))
      setTimeout(() => dismiss(id), LIFETIME[type] ?? LIFETIME.success)
    },
    [dismiss],
  )
  return { toasts, notify, dismiss }
}

export default function Toasts({ toasts, onDismiss }) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          data-toast={toast.type}
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={`toast ${toast.type === 'error' ? 'toast-error' : 'toast-success'}`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="Zamknij powiadomienie"
            onClick={() => onDismiss(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
