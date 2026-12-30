/**
 * dsh-file-manager — browser half.
 *
 * Adds Rename/Delete to right-sidebar file menus and New folder/Rename/Delete
 * to folder menus, and opens a dialog for each operation.
 */
import { FileManagerDialog } from './Dialog.jsx'
import { DeleteIcon, NewFileIcon, NewFolderIcon, RenameIcon } from './icons.jsx'
import { en, NS, zh } from './locales.js'
import { dialogStore } from './dialog-store.js'
import { baseName, directoryMenuKinds, fileMenuKinds, sessionDirectory } from './logic.js'
import { STYLES } from './styles.js'

/** Required browser services: menu registry, locale, Session list, and slots. */
export const inject = ['contextMenus', 'locale', 'sessions', 'slots']

/**
 * Client plugin body.
 * @param ctx - client root context.
 */
export function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'file-manager: locale')
  const t = ctx.locale.bind(NS)

  ctx.effect(() => {
    if (typeof document === 'undefined') return () => {}
    const style = document.createElement('style')
    style.dataset.dshFileManager = 'styles'
    style.textContent = STYLES
    document.head.append(style)
    return () => { style.remove() }
  }, 'file-manager: styles')

  const openOperation = (type, target, kind) => {
    if (type === 'newFolder' || type === 'newFile') {
      dialogStore.open({
        type,
        sessionId: target.sessionId,
        path: target.path,
        name: t(type === 'newFolder' ? 'defaultFolderName' : 'defaultFileName'),
        kind: type === 'newFile' ? 'file' : kind,
      })
      return
    }
    dialogStore.open({
      type,
      sessionId: target.sessionId,
      path: target.path,
      name: baseName(target.path),
      kind,
    })
  }

  const action = (type, target, kind, separatorBefore) => ({
    id: type,
    label: t(`menu.${type}`),
    icon: { key: `file-manager.${type}` },
    ...(separatorBefore ? { separatorBefore: true } : {}),
    ...(type === 'delete' ? { danger: true } : {}),
    run: () => { openOperation(type, target, kind) },
  })

  ctx.effect(() => ctx.contextMenus.register({
    id: 'file-manager.file',
    target: 'file',
    order: 400,
    observe: () => [ctx.locale],
    resolve: (target) => {
      const cwd = sessionDirectory(ctx.sessions, target.sessionId)
      return fileMenuKinds(target, cwd).map((type, index) => action(type, target, 'file', index === 0))
    },
  }), 'file-manager: file menu actions')

  ctx.effect(() => ctx.contextMenus.register({
    id: 'file-manager.directory',
    target: 'directory',
    order: 400,
    observe: () => [ctx.locale],
    resolve: (target) => {
      const cwd = sessionDirectory(ctx.sessions, target.sessionId)
      return directoryMenuKinds(target, cwd).map((type, index) => action(type, target, 'directory', index === 0))
    },
  }), 'file-manager: directory menu actions')

  ctx.slots.inject('contextMenu.icon', function* () {
    yield ctx.slots.register({ name: 'contextMenu.icon', key: 'file-manager.rename' }, RenameIcon)
    yield ctx.slots.register({ name: 'contextMenu.icon', key: 'file-manager.delete' }, DeleteIcon)
    yield ctx.slots.register({ name: 'contextMenu.icon', key: 'file-manager.newFolder' }, NewFolderIcon)
    yield ctx.slots.register({ name: 'contextMenu.icon', key: 'file-manager.newFile' }, NewFileIcon)
  })

  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'file-manager.dialog',
    locale: NS,
    inject: () => ({ notify: (text, success) => { ctx.contextMenus.notify(text, success) } }),
  }, FileManagerDialog))
}
