import { useCallback, useLayoutEffect, useRef } from 'react'

/** Keeps an event callback identity stable across renders while invoking the latest closure. */
export function useLatestCallback<Args extends unknown[], Result>(
  fn: (...args: Args) => Result
): (...args: Args) => Result {
  const ref = useRef(fn)
  useLayoutEffect(() => {
    ref.current = fn
  })
  return useCallback((...args: Args) => ref.current(...args), [])
}
