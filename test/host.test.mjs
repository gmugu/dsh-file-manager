/**
 * Host-half verification: the workspace fence and operations run against real
 * temporary directories, and the real API handler is driven with synthetic
 * requests. Route admission (required authentication) is verified by checking
 * the policy `apply` registers with WebServer.
 */
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { lstat, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { API_PREFIX, apply, createApiHandler, sessionWorkspaceOf } from '../lib/index.js'
import { createDirectory, createFile, isWithin, removeEntry, renameEntry, validateName } from '../lib/operations.js'

const temporary = []
async function makeDirectory(prefix = 'dsh-file-manager-') {
  const directory = await mkdtemp(join(tmpdir(), prefix))
  temporary.push(directory)
  return directory
}
async function exists(path) {
  try {
    await lstat(path)
    return true
  } catch {
    return false
  }
}
after(async () => {
  await Promise.all(temporary.map(directory => rm(directory, { recursive: true, force: true })))
})

test('isWithin compares paths with the host platform conventions', () => {
  assert.equal(isWithin('/work/proj', '/work/proj/a.txt', 'linux'), true)
  assert.equal(isWithin('/work/proj', '/work/proj2/a.txt', 'linux'), false)
  assert.equal(isWithin('C:\\work\\proj', 'c:/WORK/proj/a.txt', 'win32'), true)
  assert.equal(isWithin('C:\\work\\proj', 'C:\\work\\proj2\\a.txt', 'win32'), false)
})

test('validateName accepts normal names and rejects unsafe components', () => {
  assert.equal(validateName('notes.txt'), 'notes.txt')
  assert.equal(validateName('.hidden'), '.hidden')
  assert.equal(validateName('名前'), '名前')
  for (const name of ['', '   ', '.', '..', 'a/b', 'a\\b', 'a\0b', 'x'.repeat(256)]) {
    assert.throws(() => validateName(name), error => error.code === 'bad-request', name)
  }
})

test('removeEntry deletes files, links (links only), and directories recursively', async () => {
  const workspace = await makeDirectory()
  const outside = await makeDirectory()
  const outsideFile = join(outside, 'secret.txt')
  await writeFile(outsideFile, 'secret')
  await writeFile(join(workspace, 'a.txt'), 'a')
  await symlink(outsideFile, join(workspace, 'link-out'))
  const directory = join(workspace, 'dir')
  await mkdir(join(directory, 'sub'), { recursive: true })
  await writeFile(join(directory, 'sub', 'x.txt'), 'x')

  await removeEntry(workspace, join(workspace, 'link-out'))
  assert.equal(await exists(join(workspace, 'link-out')), false)
  assert.equal(await readFile(outsideFile, 'utf8'), 'secret')

  await removeEntry(workspace, join(workspace, 'a.txt'))
  assert.equal(await exists(join(workspace, 'a.txt')), false)

  await removeEntry(workspace, directory)
  assert.equal(await exists(directory), false)
})

test('removeEntry and renameEntry refuse the workspace root and outside paths', async () => {
  const workspace = await makeDirectory()
  const outside = await makeDirectory()
  const outsideFile = join(outside, 'x.txt')
  await writeFile(outsideFile, 'x')

  await assert.rejects(() => removeEntry(workspace, workspace), error => error.code === 'forbidden')
  await assert.rejects(() => removeEntry(workspace, join(workspace, 'sub', '..')), error => error.code === 'forbidden')
  await assert.rejects(() => renameEntry(workspace, workspace, 'renamed'), error => error.code === 'forbidden')
  await assert.rejects(() => removeEntry(workspace, outsideFile), error => error.code === 'forbidden')
  await assert.rejects(() => renameEntry(workspace, outsideFile, 'y.txt'), error => error.code === 'forbidden')
  await assert.rejects(() => createDirectory(workspace, outside, 'created'), error => error.code === 'forbidden')
  assert.equal(await readFile(outsideFile, 'utf8'), 'x')
})

test('an intermediate symlink resolving outside the workspace is refused', async () => {
  const workspace = await makeDirectory()
  const outside = await makeDirectory()
  await writeFile(join(outside, 'x.txt'), 'x')
  await symlink(outside, join(workspace, 'link'), process.platform === 'win32' ? 'junction' : 'dir')

  await assert.rejects(() => removeEntry(workspace, join(workspace, 'link', 'x.txt')), error => error.code === 'forbidden')
  await assert.rejects(() => createDirectory(workspace, join(workspace, 'link'), 'created'), error => error.code === 'forbidden')
  await assert.rejects(() => createFile(workspace, join(workspace, 'link'), 'created.txt'), error => error.code === 'forbidden')
  assert.equal(await readFile(join(outside, 'x.txt'), 'utf8'), 'x')
  assert.equal(await exists(join(outside, 'created')), false)
  assert.equal(await exists(join(outside, 'created.txt')), false)
})

test('renameEntry moves files and directories and refuses collisions', async () => {
  const workspace = await makeDirectory()
  await writeFile(join(workspace, 'a.txt'), 'hello')
  await writeFile(join(workspace, 'c.txt'), 'c')

  const renamed = await renameEntry(workspace, join(workspace, 'a.txt'), 'b.txt')
  assert.equal(basename(renamed.newPath), 'b.txt')
  assert.equal(await readFile(join(workspace, 'b.txt'), 'utf8'), 'hello')

  await assert.rejects(() => renameEntry(workspace, join(workspace, 'b.txt'), 'c.txt'), error => error.code === 'conflict')
  assert.equal(await readFile(join(workspace, 'c.txt'), 'utf8'), 'c')

  const same = await renameEntry(workspace, join(workspace, 'b.txt'), 'b.txt')
  assert.equal(same.path, same.newPath)

  const directory = join(workspace, 'dir')
  await mkdir(directory)
  await writeFile(join(directory, 'inner.txt'), 'inner')
  await renameEntry(workspace, directory, 'dir2')
  assert.equal(await readFile(join(workspace, 'dir2', 'inner.txt'), 'utf8'), 'inner')
  assert.equal(await exists(directory), false)
})

test('renameEntry and createDirectory reject invalid names', async () => {
  const workspace = await makeDirectory()
  await writeFile(join(workspace, 'a.txt'), 'a')
  for (const name of ['', '.', '..', 'x/y', 'x\\y']) {
    await assert.rejects(() => renameEntry(workspace, join(workspace, 'a.txt'), name), error => error.code === 'bad-request', name)
    await assert.rejects(() => createDirectory(workspace, workspace, name), error => error.code === 'bad-request', name)
  }
})

test('createDirectory creates only below an existing workspace directory', async () => {
  const workspace = await makeDirectory()
  const created = await createDirectory(workspace, workspace, 'new')
  assert.equal(basename(created.path), 'new')
  assert.equal(await exists(join(workspace, 'new')), true)
  await assert.rejects(() => createDirectory(workspace, workspace, 'new'), error => error.code === 'conflict')
  await assert.rejects(() => createDirectory(workspace, join(workspace, 'missing'), 'x'), error => error.code === 'not-found')

  await writeFile(join(workspace, 'file.txt'), 'x')
  await assert.rejects(() => createDirectory(workspace, join(workspace, 'file.txt'), 'x'), error => error.code === 'bad-request')
})

test('createFile creates an empty file without overwriting existing entries', async () => {
  const workspace = await makeDirectory()
  const created = await createFile(workspace, workspace, 'empty.txt')
  assert.equal(basename(created.path), 'empty.txt')
  const info = await lstat(join(workspace, 'empty.txt'))
  assert.equal(info.isFile(), true)
  assert.equal(info.size, 0)

  await assert.rejects(() => createFile(workspace, workspace, 'empty.txt'), error => error.code === 'conflict')
  await assert.rejects(() => createFile(workspace, join(workspace, 'missing'), 'x.txt'), error => error.code === 'not-found')

  await writeFile(join(workspace, 'kept.txt'), 'keep me')
  await assert.rejects(() => createFile(workspace, workspace, 'kept.txt'), error => error.code === 'conflict')
  assert.equal(await readFile(join(workspace, 'kept.txt'), 'utf8'), 'keep me')
  await assert.rejects(() => createFile(workspace, join(workspace, 'kept.txt'), 'x.txt'), error => error.code === 'bad-request')

  for (const name of ['', '.', '..', 'x/y', 'x\\y']) {
    await assert.rejects(() => createFile(workspace, workspace, name), error => error.code === 'bad-request', name)
  }
})

test('sessionWorkspaceOf prefers workingDirectory and rejects remote hosts', () => {
  const session = { header: { cwd: '/from-header' } }
  const sessions = { get: id => (id === 's' ? session : undefined) }
  assert.equal(sessionWorkspaceOf({ sessions, get: () => undefined }, 's'), '/from-header')
  assert.equal(sessionWorkspaceOf({
    sessions,
    get: () => ({ get: () => '/from-service', host: () => undefined }),
  }, 's'), '/from-service')
  assert.throws(() => sessionWorkspaceOf({
    sessions,
    get: () => ({ get: () => '/from-service', host: () => ({ id: 'remote' }) }),
  }, 's'), error => error.code === 'unsupported-host')
  assert.throws(() => sessionWorkspaceOf({ sessions, get: () => undefined }, 'missing'), error => error.code === 'not-found')
  assert.throws(() => sessionWorkspaceOf({
    sessions: { get: () => ({ header: {} }) },
    get: () => undefined,
  }, 's'), error => error.code === 'not-found')
})

function makeReq({ url, method = 'POST', body } = {}) {
  const chunks = body === undefined
    ? []
    : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body), 'utf8')]
  return {
    method,
    url,
    async *[Symbol.asyncIterator]() {
      for (const chunk of chunks) yield chunk
    },
  }
}

function makeRes() {
  const res = { statusCode: 0, headers: undefined, body: '' }
  res.writeHead = (statusCode, headers) => {
    res.statusCode = statusCode
    res.headers = headers
  }
  res.end = (chunk) => {
    if (chunk === undefined) return
    res.body += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk)
  }
  return res
}

function makeCtx(cwd) {
  return {
    sessions: { get: id => (id === 's' && cwd !== undefined ? { header: { cwd } } : undefined) },
    get: () => undefined,
  }
}

async function call(handler, request) {
  const res = makeRes()
  await handler(request, res)
  return {
    status: res.statusCode,
    body: res.body,
    json: res.body === '' ? undefined : JSON.parse(res.body),
  }
}

async function post(ctx, method, payload, extra = {}) {
  return call(createApiHandler(ctx), makeReq({
    url: `${API_PREFIX}/${method}`,
    body: payload,
    ...extra,
  }))
}

test('the API performs rename, mkdir, createFile, and remove inside the Session workspace', async () => {
  const workspace = await makeDirectory()
  await writeFile(join(workspace, 'a.txt'), 'a')
  const ctx = makeCtx(workspace)

  const renamed = await post(ctx, 'fs.rename', { sessionId: 's', path: join(workspace, 'a.txt'), newName: 'b.txt' })
  assert.equal(renamed.status, 200)
  assert.equal(renamed.json.ok, true)
  assert.equal(basename(renamed.json.value.newPath), 'b.txt')

  const created = await post(ctx, 'fs.mkdir', { sessionId: 's', path: workspace, name: 'folder' })
  assert.equal(created.status, 200)
  assert.equal(created.json.ok, true)
  assert.equal(await exists(join(workspace, 'folder')), true)

  const createdFile = await post(ctx, 'fs.createFile', { sessionId: 's', path: workspace, name: 'empty.txt' })
  assert.equal(createdFile.status, 200)
  assert.equal(createdFile.json.ok, true)
  assert.equal(await readFile(join(workspace, 'empty.txt'), 'utf8'), '')

  const removed = await post(ctx, 'fs.remove', { sessionId: 's', path: join(workspace, 'b.txt') })
  assert.equal(removed.status, 200)
  assert.equal(removed.json.ok, true)
  assert.equal(await exists(join(workspace, 'b.txt')), false)
})

test('the API rejects bad methods, unknown methods, malformed bodies, and oversized bodies', async () => {
  const workspace = await makeDirectory()
  const handler = createApiHandler(makeCtx(workspace))

  const get = await call(handler, makeReq({ method: 'GET', url: `${API_PREFIX}/fs.remove` }))
  assert.equal(get.status, 405)
  assert.equal(get.json.error.code, 'method-error')

  const unknown = await call(handler, makeReq({ url: `${API_PREFIX}/fs.unknown`, body: '{}' }))
  assert.equal(unknown.status, 404)
  assert.equal(unknown.json.error.code, 'unknown-method')

  const malformed = await call(handler, makeReq({ url: `${API_PREFIX}/fs.remove`, body: '{' }))
  assert.equal(malformed.status, 400)
  assert.equal(malformed.json.error.code, 'bad-request')

  const oversized = await call(handler, makeReq({
    url: `${API_PREFIX}/fs.remove`,
    body: JSON.stringify({ sessionId: 's', path: 'x'.repeat(70 * 1024) }),
  }))
  assert.equal(oversized.status, 400)
  assert.equal(oversized.json.error.code, 'bad-request')
})

test('apply registers the authenticated prefix route', () => {
  const routes = []
  const ctx = {
    sessions: { get: () => undefined },
    get: () => undefined,
    effect: (callback) => callback(),
    webServer: {
      register: (route) => {
        routes.push(route)
        return () => {}
      },
    },
  }
  apply(ctx)
  assert.equal(routes.length, 1)
  assert.equal(routes[0].kind, 'prefix')
  assert.equal(routes[0].path, API_PREFIX)
  assert.equal(routes[0].auth, 'required')
  assert.equal(typeof routes[0].handler, 'function')
})
