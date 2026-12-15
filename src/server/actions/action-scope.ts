import "server-only"
import { AsyncLocalStorage } from "node:async_hooks"

// Marks code running inside a server action (runAction). Access checks use
// it to answer the way the caller can show: an action returns the message
// to its form; a page shows the 403 page instead of a crash.

const scope = new AsyncLocalStorage<true>()

export function runInAction<T>(fn: () => Promise<T>): Promise<T> {
  return scope.run(true, fn)
}

export const inAction = (): boolean => scope.getStore() === true
