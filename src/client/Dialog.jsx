/**
 * The file-manager confirmation/input dialog. It is portalled to document.body
 * so it sits above every panel, mirrors the host Modal's sizing and focus
 * behavior, and keeps Escape/Tab ownership at the document level while the
 * request is in flight.
 */
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { api } from './api.js'
import { dialogStore } from './dialog-store.js'
import { CloseIcon } from './icons.jsx'
import { baseName, errorKind, errorMessageKey, nameErrorMessageKey, validateName } from './logic.js'

const FOCUSABLE = [
  'button:not([disabled])',
  'input:not([disabled])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  'a[href]',
  '[tabindex="0"]',
].join(', ')

/**
 * Root overlay occupant: subscribes to the shared dialog store.
 * @param props.t - localized file-manager translate.
 * @param props.notify - shared context-menu toast notifier.
 * @returns the dialog through a portal, or null.
 */
export function FileManagerDialog({ t, notify }) {
  const dialog = useSyncExternalStore(dialogStore.subscribe, dialogStore.getSnapshot, dialogStore.getSnapshot)
  if (dialog === null) return null
  return <DialogBody key={dialog.id} dialog={dialog} t={t} notify={notify} />
}

/**
 * Turn one failure into a localized line.
 * @param t - localized translate.
 * @param reason - thrown API error or unknown value.
 * @returns the localized message.
 */
function errorLine(t, reason) {
  const message = reason instanceof Error && reason.message !== '' ? reason.message : String(reason ?? '')
  return t(errorMessageKey(reason), { message })
}

/** Restore focus to the Files page or preview landmark when the opening row is gone. */
function restoreLandmarkFocus() {
  if (typeof document === 'undefined') return
  const landmark = document.querySelector('[data-files-page] [data-files-path], [data-textpreview-path], [data-session-panel-project]')
  if (landmark instanceof HTMLElement) landmark.focus({ preventScroll: true })
}

/**
 * One dialog occurrence: an input for rename/new-folder, or a destructive
 * confirmation for delete.
 * @param props.dialog - captured operation.
 * @param props.t - localized file-manager translate.
 * @param props.notify - shared context-menu toast notifier.
 * @returns the form dialog.
 */
function DialogBody({ dialog, t, notify }) {
  const type = dialog.type
  const isDelete = type === 'delete'
  const [value, setValue] = useState(isDelete ? '' : (dialog.name ?? ''))
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const cancelRef = useRef(null)
  const previousFocus = useRef(typeof document === 'undefined' ? null : document.activeElement)
  const composition = useRef({ composing: false, ended: false })
  const titleId = useId()
  const inputId = useId()
  const errorId = useId()
  const name = dialog.name ?? baseName(dialog.path)
  const title = isDelete
    ? t(dialog.kind === 'directory' ? 'dialog.deleteDirectoryTitle' : 'dialog.deleteFileTitle')
    : t(type === 'rename'
      ? 'dialog.renameTitle'
      : type === 'newFolder' ? 'dialog.newFolderTitle' : 'dialog.newFileTitle')
  const description = isDelete
    ? t(dialog.kind === 'directory' ? 'dialog.deleteDirectoryDescription' : 'dialog.deleteFileDescription', { name })
    : t(type === 'rename'
      ? 'dialog.renameDescription'
      : type === 'newFolder' ? 'dialog.newFolderDescription' : 'dialog.newFileDescription')
  const confirmLabel = isDelete
    ? t('dialog.confirmDelete')
    : t(type === 'rename' ? 'dialog.confirmRename' : 'dialog.confirmCreate')

  // IME composition guard, mirroring the host modal layer's keyboard behavior:
  // keep the closing keydown after compositionend guarded until its keyup, and
  // reset on window blur when a composition is interrupted.
  useEffect(() => {
    const state = composition.current
    const start = () => { state.composing = true }
    const end = () => { state.composing = false; state.ended = true }
    const release = () => { state.ended = false }
    const blur = () => { state.composing = false; state.ended = false }
    document.addEventListener('compositionstart', start, true)
    document.addEventListener('compositionend', end, true)
    document.addEventListener('keyup', release, true)
    document.defaultView?.addEventListener('blur', blur)
    return () => {
      document.removeEventListener('compositionstart', start, true)
      document.removeEventListener('compositionend', end, true)
      document.removeEventListener('keyup', release, true)
      document.defaultView?.removeEventListener('blur', blur)
    }
  }, [])

  // Initial focus, and return focus when the dialog closes. The element that
  // opened a context menu belongs to the menu's exiting DOM, so a persistent
  // Files/preview landmark is the fallback once that element is gone.
  useEffect(() => {
    const previous = previousFocus.current
    const fallback = typeof document === 'undefined'
      ? null
      : document.querySelector('[data-files-page] [data-files-path], [data-textpreview-path], [data-session-panel-project]')
    if (isDelete) cancelRef.current?.focus()
    else {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
      else if (fallback instanceof HTMLElement && fallback.isConnected) fallback.focus({ preventScroll: true })
      else restoreLandmarkFocus()
    }
  }, [isDelete])

  // Move focus inside the dialog before its controls become disabled; the
  // input stays focusable as read-only so the request's pending state cannot
  // drop keyboard ownership to <body>.
  useEffect(() => {
    if (!pending) return
    if (isDelete) dialogRef.current?.focus()
    else inputRef.current?.focus()
  }, [pending, isDelete])

  // Move focus to the field only for a field-level failure (invalid name,
  // conflict). Operation-level failures such as a timeout leave focus where it
  // was and stay dialog-level feedback.
  useEffect(() => {
    if (pending || error === null || error.kind !== 'field' || isDelete) return
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [error, pending, isDelete])

  // Document-level keyboard ownership: the focused control may be disabled by
  // the browser when the request starts, and a lost focus must still close the
  // dialog with Escape and stay inside it with Tab.
  useEffect(() => {
    const keydown = (event) => {
      const state = composition.current
      const guarded = state.composing || state.ended || event.isComposing || event.keyCode === 229
      state.ended = false
      if (event.defaultPrevented || guarded || event.ctrlKey || event.altKey || event.metaKey) return
      if (event.key === 'Escape' && !event.shiftKey) {
        event.preventDefault()
        event.stopPropagation()
        if (!event.repeat && !pending) dialogStore.close(dialog.id)
        return
      }
      if (event.key !== 'Tab') return
      const element = dialogRef.current
      if (element === null) return
      const items = [...element.querySelectorAll(FOCUSABLE)]
        .filter(item => item instanceof HTMLElement && !item.hidden)
      const first = items[0] ?? element
      const last = items[items.length - 1] ?? element
      const active = document.activeElement
      const atEdge = event.shiftKey ? active === first : active === last
      if (active === element || !element.contains(active) || atEdge) {
        event.preventDefault()
        event.stopPropagation()
        const target = event.shiftKey ? last : first
        target.focus()
      }
    }
    document.addEventListener('keydown', keydown, true)
    return () => { document.removeEventListener('keydown', keydown, true) }
  }, [pending, dialog.id])

  const close = () => {
    if (!pending) dialogStore.close(dialog.id)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (pending) return
    if (!isDelete) {
      const reason = validateName(value)
      if (reason !== undefined) {
        setError({ kind: 'field', text: t(nameErrorMessageKey(reason)) })
        if (inputRef.current !== null) {
          inputRef.current.focus()
          inputRef.current.select()
        }
        return
      }
      if (type === 'rename' && value === dialog.name) {
        dialogStore.close(dialog.id)
        return
      }
    }
    setError(null)
    setPending(true)
    try {
      if (type === 'rename') await api.rename(dialog.sessionId, dialog.path, value)
      else if (type === 'newFolder') await api.mkdir(dialog.sessionId, dialog.path, value)
      else if (type === 'newFile') await api.createFile(dialog.sessionId, dialog.path, value)
      else await api.remove(dialog.sessionId, dialog.path)
      dialogStore.close(dialog.id)
      const changedName = type === 'delete' ? name : value
      notify(t(type === 'rename'
        ? 'success.renamed'
        : type === 'newFolder'
          ? 'success.folderCreated'
          : type === 'newFile' ? 'success.fileCreated' : 'success.deleted', { name: changedName }), true)
    } catch (reason) {
      setPending(false)
      setError({ kind: errorKind(reason), text: errorLine(t, reason) })
    }
  }

  return createPortal((
    <div className="dfm-root" role="presentation">
      <div className="dfm-mask" aria-hidden="true" onClick={close} />
      <form
        ref={dialogRef}
        className="dfm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={pending || undefined}
        tabIndex={-1}
        noValidate
        onSubmit={submit}
      >
        <div className="dfm-content">
          <div className="dfm-header">
            <h2 id={titleId} className="dfm-title">{title}</h2>
            <button type="button" className="dfm-close" aria-label={t('dialog.close')} onClick={close} disabled={pending}>
              <CloseIcon />
            </button>
          </div>
          <p className="dfm-description">{description}</p>
          <p className="dfm-path" title={dialog.path}>{dialog.path}</p>
          {(!isDelete || error !== null) && (
            <div className="dfm-body">
              {!isDelete && (
                <label className="dfm-field" htmlFor={inputId}>
                  <span className="dfm-label">{t('dialog.nameLabel')}</span>
                  <span className="dfm-input-wrap">
                    <input
                      ref={inputRef}
                      id={inputId}
                      className="dfm-input"
                      type="text"
                      value={value}
                      readOnly={pending}
                      aria-invalid={error?.kind === 'field' || undefined}
                      aria-describedby={error?.kind === 'field' ? errorId : undefined}
                      autoComplete="off"
                      spellCheck={false}
                      onChange={(event) => {
                        setValue(event.target.value)
                        if (error?.kind === 'field') setError(null)
                      }}
                    />
                  </span>
                </label>
              )}
              {error !== null && <p id={errorId} className="dfm-error" role="alert">{error.text}</p>}
            </div>
          )}
        </div>
        <div className="dfm-footer">
          <button
            ref={cancelRef}
            type="button"
            className="dfm-button dfm-button-outline"
            onClick={close}
            disabled={pending}
          >
            {t('dialog.cancel')}
          </button>
          <button
            type="submit"
            className={`dfm-button dfm-button-primary${isDelete ? ' dfm-button-danger' : ''}`}
            disabled={pending}
          >
            {pending ? t('dialog.working') : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  ), document.body)
}
