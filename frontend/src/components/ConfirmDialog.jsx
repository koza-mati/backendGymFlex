import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

const ConfirmContext = createContext(() => Promise.resolve(false))

// confirm({ title, message, confirmLabel }) zwraca true tylko po kliknięciu przycisku potwierdzenia;
// Anuluj, Escape i kliknięcie w tło dają false.
export const useConfirm = () => useContext(ConfirmContext)

export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null)
  const confirm = useCallback((options) => new Promise((resolve) => setRequest({ ...options, resolve })), [])
  const close = (answer) => {
    request?.resolve(answer)
    setRequest(null)
  }
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && <ConfirmDialog request={request} onClose={close} />}
    </ConfirmContext.Provider>
  )
}

function ConfirmDialog({ request, onClose }) {
  const cancelRef = useRef(null)
  useEffect(() => {
    cancelRef.current?.focus()
    const onKey = (event) => event.key === 'Escape' && onClose(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose(false)}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="dialog"
      >
        <h2 id="confirm-title" className="text-lg font-extrabold">
          {request.title}
        </h2>
        <p id="confirm-message" className="mt-2 text-sm leading-6 text-slate-600">
          {request.message}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button ref={cancelRef} type="button" className="button-outline" onClick={() => onClose(false)}>
            Anuluj
          </button>
          <button type="button" className="button-danger" onClick={() => onClose(true)}>
            {request.confirmLabel || 'Potwierdź'}
          </button>
        </div>
      </div>
    </div>
  )
}
