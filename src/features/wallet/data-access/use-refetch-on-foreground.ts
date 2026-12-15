import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'

/** Calls `refetch` whenever the app comes back to the foreground, e.g. after a trip to the faucet in the browser. */
export function useRefetchOnForeground(refetch: () => unknown, enabled = true) {
  const latest = useRef(refetch)
  useEffect(() => {
    latest.current = refetch
  })
  useEffect(() => {
    if (!enabled) return
    let last = AppState.currentState
    const sub = AppState.addEventListener('change', (next) => {
      if (last !== 'active' && next === 'active') void latest.current()
      last = next
    })
    return () => sub.remove()
  }, [enabled])
}
