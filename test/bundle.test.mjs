/**
 * Smoke-test the built browser bundle without rendering React: it loads the
 * real lib/client.js envelope with a stub module table and drives the plugin's
 * apply() and menu resolvers against a fake Client context. This catches a
 * stale build, a bad import, or a broken menu registration rule.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

const stubModule = new Proxy({}, {
  get: (_target, property) => {
    if (property === '__esModule') return true
    return () => {}
  },
})

const stubRequire = (id) => {
  if (id === 'react' || id === 'react-dom' || id === 'react/jsx-runtime') return stubModule
  throw new Error(`unexpected browser module import: ${id}`)
}

test('the built client bundle applies and registers its menus and slots', async () => {
  const previousWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window') ? globalThis.window : undefined
  const previousDocument = Object.prototype.hasOwnProperty.call(globalThis, 'document') ? globalThis.document : undefined
  let definition
  const appended = []
  const fakeDocument = {
    createElement: tag => ({ tagName: tag, dataset: {}, textContent: '' }),
    head: { append: node => { appended.push(node) } },
    body: {},
    addEventListener() {},
    removeEventListener() {},
    querySelector: () => null,
    defaultView: null,
  }
  const contributions = []
  const slots = []
  let dictionaries
  const ctx = {
    locale: {
      register: (_ns, value) => {
        dictionaries = value
        return () => {}
      },
      bind: () => (key, params) => {
        if (params === undefined) return key
        return `${key}(${Object.values(params).join(',')})`
      },
    },
    sessions: {
      list: {
        getSnapshot: () => ({
          byId: { 'session-1': { cwd: '/work/proj' } },
        }),
      },
    },
    contextMenus: {
      register: (contribution) => {
        contributions.push(contribution)
        return () => {}
      },
      notify() {},
    },
    slots: {
      register: (options, component) => {
        slots.push({ options, component })
        return () => {}
      },
      inject: (_slot, callback) => {
        const result = callback()
        if (result !== null && typeof result === 'object' && typeof result[Symbol.iterator] === 'function') {
          for (const _ignored of result) { /* registrations are recorded by register() */ }
        }
        return () => {}
      },
    },
    effect: (callback) => {
      callback()
      return () => {}
    },
  }

  globalThis.window = {
    __ModuleLoader__: { load: (value) => { definition = value } },
  }
  globalThis.document = fakeDocument
  try {
    await import('../lib/client.js')
    assert.ok(definition, 'the bundle registered a ModuleLoader definition')
    assert.equal(definition.id, 'dsh-file-manager')
    const plugin = definition.factory(stubRequire)
    assert.deepEqual(plugin.inject, ['contextMenus', 'locale', 'sessions', 'slots'])
    plugin.apply(ctx)
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  }

  assert.equal(typeof dictionaries?.zh === 'object' && typeof dictionaries?.en === 'object', true)
  assert.equal(appended.length, 1)
  assert.equal(appended[0].textContent.includes('.dfm-dialog'), true)

  const fileContribution = contributions.find(contribution => contribution.target === 'file')
  const directoryContribution = contributions.find(contribution => contribution.target === 'directory')
  assert.ok(fileContribution !== undefined)
  assert.ok(directoryContribution !== undefined)

  const fileTarget = { sessionId: 'session-1', path: '/work/proj/a.txt', paneId: 'pane-1' }
  const fileActions = fileContribution.resolve(fileTarget, new AbortController().signal)
  assert.deepEqual(fileActions.map(action => action.id), ['rename', 'delete'])
  assert.equal(fileActions[0].icon.key, 'file-manager.rename')
  assert.equal(fileActions[1].danger, true)
  assert.deepEqual(fileContribution.resolve({ ...fileTarget, paneId: undefined }, new AbortController().signal), [])
  assert.deepEqual(fileContribution.resolve({ ...fileTarget, path: '/work/other/a.txt' }, new AbortController().signal), [])

  const root = directoryContribution.resolve({ sessionId: 'session-1', path: '/work/proj' }, new AbortController().signal)
  assert.deepEqual(root.map(action => action.id), ['newFolder', 'newFile'])
  assert.equal(root[1].icon.key, 'file-manager.newFile')
  const child = directoryContribution.resolve({ sessionId: 'session-1', path: '/work/proj/sub' }, new AbortController().signal)
  assert.deepEqual(child.map(action => action.id), ['newFolder', 'newFile', 'rename', 'delete'])
  assert.deepEqual(directoryContribution.resolve({ sessionId: 'session-1', path: '/work/other' }, new AbortController().signal), [])

  const slotIds = slots.map(entry => entry.options.name)
  assert.equal(slotIds.includes('shell.overlay'), true)
  assert.equal(slots.find(entry => entry.options.name === 'shell.overlay').options.id, 'file-manager.dialog')
  assert.equal(slotIds.includes('sidebar.right.tab.files.actions'), false)
  for (const key of ['file-manager.rename', 'file-manager.delete', 'file-manager.newFolder', 'file-manager.newFile']) {
    assert.equal(slots.some(entry => entry.options.name === 'contextMenu.icon' && entry.options.key === key), true, key)
  }
})
