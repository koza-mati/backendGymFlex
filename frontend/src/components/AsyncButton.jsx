import { useCallback, useRef, useState } from 'react'

// Wraps an async function so it cannot run twice at the same time; `pending` is true while it runs.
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

// Button for an async action: disabled (and optionally relabelled) until the returned promise settles.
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
