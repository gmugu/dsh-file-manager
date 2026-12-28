/**
 * The one pending file-manager dialog. Menu actions open it; the root overlay
 * renders it. A dialog carries an increasing id so a stale completion cannot
 * close a newer dialog.
 */

/**
 * Create an observable dialog store.
 * @returns open, close, subscribe, and getSnapshot methods.
 */
export function createDialogStore() {
  let current = null
  let sequence = 0
  const listeners = new Set()
  const publish = () => {
    for (const listener of [...listeners]) listener()
  }
  return {
    /**
     * Open a dialog, replacing any current one.
     * @param dialog - type, Session, path, and initial name.
     */
    open(dialog) {
      current = { ...dialog, id: ++sequence }
      publish()
    },
    /**
     * Close the dialog, optionally only when a specific occurrence is current.
     * @param id - occurrence id captured when the action started.
     */
    close(id) {
      if (current === null) return
      if (id !== undefined && current.id !== id) return
      current = null
      publish()
    },
    /** @param listener - called after every change. @returns unsubscribe. */
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    /** @returns the current dialog or null. */
    getSnapshot() {
      return current
    },
  }
}

/** The module's dialog store shared by menu actions and the overlay. */
export const dialogStore = createDialogStore()
