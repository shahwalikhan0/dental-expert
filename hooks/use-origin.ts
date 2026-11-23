'use client'

import { useSyncExternalStore } from 'react'

/** The origin never changes while the page is open, so there is nothing to subscribe to. */
const noSubscription = () => () => {}

/**
 * Where this deployment is being used from, `https://host`, for a link that
 * has to work when it is copied out of the app.
 *
 * Empty on the server and in the first client render, so the two agree and
 * there is no hydration mismatch; the real origin follows straight after.
 */
export function useOrigin(): string {
  return useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => ''
  )
}
