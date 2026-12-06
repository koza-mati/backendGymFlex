import { useCallback, useRef, useState } from 'react'

// Blokuje ponowne wywołanie, dopóki poprzednie się nie skończy (np. podwójny klik przy zakupie).
export function usePending() {
  const [pending, setPending] = useState(false)
  const running = useRef(false)
  const wrap = useCallback(
    (fn) =>
      async (...args) => {
        if (running.current) return undefined
        running.current = true
        setPending(true)
        try {
          return await fn(...args)
        } finally {
          running.current = false
          setPending(false)
        }
      },
    [],
  )
  return [pending, wrap]
}

// Przycisk wyłączony (opcjonalnie z innym napisem), dopóki akcja się nie zakończy.
export default function AsyncButton({ onClick, disabled, pendingText, children, ...props }) {
  const [pending, wrap] = usePending()
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      onClick={wrap(async (event) => onClick?.(event))}
    >
      {pending && pendingText ? pendingText : children}
    </button>
  )
}
