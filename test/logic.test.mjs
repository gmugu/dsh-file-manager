/**
 * Client-logic and dialog-store tests. These run in Node without a browser so
 * the menu-scoping rules, path comparisons, and name validation can be checked
 * independently of the built bundle.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDialogStore } from '../src/client/dialog-store.js'
import {
  baseName,
  directoryMenuKinds,
  errorKind,
  errorMessageKey,
  fileMenuKinds,
  isSamePath,
  isWithinPath,
  nameErrorMessageKey,
  sessionDirectory,
  sessionDirectoryFromSnapshot,
  validateName,
} from '../src/client/logic.js'

test('isWithinPath compares POSIX paths lexically', () => {
  assert.equal(isWithinPath('/work/proj', '/work/proj/a.txt'), true)
  assert.equal(isWithinPath('/work/proj', '/work/proj'), true)
  assert.equal(isWithinPath('/work/proj', '/work/proj2/a.txt'), false)
  assert.equal(isWithinPath('/work/proj', '/work/proj/../other'), false)
  assert.equal(isWithinPath('/work/proj', 'sub/file.txt'), true)
  assert.equal(isWithinPath('/work/proj', '../proj-other/file.txt'), false)
  assert.equal(isWithinPath('/', '/etc/hosts'), true)
})

test('isWithinPath compares Windows paths case-insensitively', () => {
  assert.equal(isWithinPath('C:\\work\\proj', 'C:/work/proj/a.txt'), true)
  assert.equal(isWithinPath('C:\\work\\proj', 'c:\\WORK\\proj\\a.txt'), true)
  assert.equal(isWithinPath('C:\\work\\proj', 'C:\\work\\proj2\\a.txt'), false)
  assert.equal(isWithinPath('C:\\work\\proj', 'D:\\work\\proj\\a.txt'), false)
  assert.equal(isWithinPath('C:\\work\\proj', 'sub\\a.txt'), true)
  assert.equal(isWithinPath('C:\\', 'C:\\note.txt'), true)
  assert.equal(isWithinPath('\\\\server\\share', '\\\\server\\share\\dir'), true)
})

test('isSamePath distinguishes a root from a child and tolerates trailing separators', () => {
  assert.equal(isSamePath('/work/proj', '/work/proj/'), true)
  assert.equal(isSamePath('/work/proj', '/work/proj/a'), false)
  assert.equal(isSamePath('C:\\work\\proj', 'c:/work/proj/'), true)
  assert.equal(isSamePath('C:\\work\\proj', 'C:\\work\\proj\\a'), false)
})

test('file menu applies only to a right-sidebar file inside the workspace', () => {
  const cwd = '/work/proj'
  assert.deepEqual(fileMenuKinds({ sessionId: 's', path: '/work/proj/a.txt', paneId: 'p' }, cwd), ['rename', 'delete'])
  assert.deepEqual(fileMenuKinds({ sessionId: 's', path: '/work/proj/a.txt' }, cwd), [])
  assert.deepEqual(fileMenuKinds({ sessionId: 's', path: '/work/other/a.txt', paneId: 'p' }, cwd), [])
  assert.deepEqual(fileMenuKinds({ sessionId: 's', path: '/work/proj/a.txt', paneId: 'p' }, undefined), [])
})

test('directory menu offers New file and New folder at the workspace root and skips outside paths', () => {
  const cwd = '/work/proj'
  assert.deepEqual(directoryMenuKinds({ sessionId: 's', path: '/work/proj' }, cwd), ['newFile', 'newFolder'])
  assert.deepEqual(directoryMenuKinds({ sessionId: 's', path: '/work/proj/sub' }, cwd), ['newFile', 'newFolder', 'rename', 'delete'])
  assert.deepEqual(directoryMenuKinds({ sessionId: 's', path: '/work/other' }, cwd), [])
  assert.deepEqual(directoryMenuKinds({ sessionId: 's', path: '/work/proj' }, undefined), [])
})

test('sessionDirectoryFromSnapshot follows the native workingDirectory precedence', () => {
  const id = 'session-1'
  assert.equal(sessionDirectoryFromSnapshot({
    projectionsBySession: { [id]: { values: { workingDirectory: '/projected' } } },
    byId: { [id]: { projectionValues: { workingDirectory: '/header-projection' }, cwd: '/header' } },
  }, id), '/projected')
  assert.equal(sessionDirectoryFromSnapshot({
    projectionsBySession: { [id]: { values: {} } },
    byId: { [id]: { projectionValues: { workingDirectory: '/header-projection' }, cwd: '/header' } },
  }, id), '/header-projection')
  assert.equal(sessionDirectoryFromSnapshot({
    byId: { [id]: { cwd: '/header' } },
  }, id), '/header')
  assert.equal(sessionDirectoryFromSnapshot({}, id), undefined)
})

test('sessionDirectory reads the injected sessions list snapshot', () => {
  const sessions = { list: { getSnapshot: () => ({ byId: { s: { cwd: '/workspace' } } }) } }
  assert.equal(sessionDirectory(sessions, 's'), '/workspace')
  assert.equal(sessionDirectory(undefined, 's'), undefined)
})

test('validateName accepts normal names and reports specific reasons', () => {
  assert.equal(validateName('notes.txt'), undefined)
  assert.equal(validateName('.hidden'), undefined)
  assert.equal(validateName('a b'), undefined)
  assert.equal(validateName('名前'), undefined)
  assert.equal(validateName(''), 'empty')
  assert.equal(validateName('   '), 'empty')
  assert.equal(validateName('.'), 'dots')
  assert.equal(validateName('..'), 'dots')
  assert.equal(validateName('a/b'), 'separators')
  assert.equal(validateName('a\\b'), 'separators')
  assert.equal(validateName('a\0b'), 'separators')
  assert.equal(validateName('x'.repeat(256)), 'tooLong')
  assert.equal(nameErrorMessageKey('separators'), 'error.nameSeparators')
})

test('errorMessageKey maps host and transport codes', () => {
  assert.equal(errorMessageKey({ code: 'conflict' }), 'error.conflict')
  assert.equal(errorMessageKey({ code: 'unsupported-host' }), 'error.unsupportedHost')
  assert.equal(errorMessageKey({ code: 'network' }), 'error.network')
  assert.equal(errorMessageKey({ code: 'timeout' }), 'error.timeout')
  assert.equal(errorMessageKey({ code: 'something-new' }), 'error.generic')
  assert.equal(errorMessageKey(undefined), 'error.generic')
})

test('errorKind keeps validation-shaped failures on the field', () => {
  assert.equal(errorKind({ code: 'bad-request' }), 'field')
  assert.equal(errorKind({ code: 'conflict' }), 'field')
  assert.equal(errorKind({ code: 'timeout' }), 'operation')
  assert.equal(errorKind({ code: 'unsupported-host' }), 'operation')
  assert.equal(errorKind(undefined), 'operation')
})

test('baseName keeps the final component without a trailing separator', () => {
  assert.equal(baseName('/work/proj/a.txt'), 'a.txt')
  assert.equal(baseName('C:\\work\\proj\\dir\\'), 'dir')
  assert.equal(baseName('/work/proj/'), 'proj')
})

test('dialog store notifies subscribers and only lets the current id close', () => {
  const store = createDialogStore()
  let notifications = 0
  const unsubscribe = store.subscribe(() => { notifications += 1 })
  store.open({ type: 'rename', sessionId: 's', path: '/a', name: 'a' })
  const first = store.getSnapshot()
  assert.equal(first.type, 'rename')
  assert.equal(first.id, 1)
  store.open({ type: 'delete', sessionId: 's', path: '/b', name: 'b' })
  const second = store.getSnapshot()
  assert.notEqual(second.id, first.id)
  store.close(first.id)
  assert.equal(store.getSnapshot(), second)
  store.close(second.id)
  assert.equal(store.getSnapshot(), null)
  store.close(second.id)
  assert.equal(notifications, 3)
  unsubscribe()
})
