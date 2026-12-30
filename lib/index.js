/**
 * dsh-file-manager — Host half.
 *
 * Mounts the authenticated `/file-manager/api` JSON route used by the Client
 * context-menu actions. Each operation resolves the Session's effective
 * working directory on the Host and confines the mutation to that workspace.
 *
 * The route is local to the Host: Sessions whose working directory selects a
 * remote execution host are refused rather than applying the change to a
 * same-looking local path.
 */
import { createDirectory, createFile, removeEntry, renameEntry } from './operations.js'
import { FileManagerError, readJsonBody, requireString, writeError, writeOk } from './wire.js'

/** Plugin identity for cordis.yml rows. */
export const name = 'dsh-file-manager'

/** Required Host services: the HTTP route table and the Session store. */
export const inject = ['webServer', 'sessions']

/** URL prefix of this plugin's JSON API. */
export const API_PREFIX = '/file-manager/api'

/**
 * Resolve the Session's effective working directory and reject remote execution
 * hosts. The `workingDirectory` service is optional; without it the Session
 * header remains the source of the original project directory.
 * @param ctx - Host plugin context.
 * @param sessionId - Session identity sent on the wire.
 * @returns the absolute directory that bounds the operation.
 */
export function sessionWorkspaceOf(ctx, sessionId) {
  const session = ctx.sessions.get(sessionId)
  if (session === undefined) {
    throw new FileManagerError('not-found', `session "${sessionId}" is not available`)
  }
  const workingDirectory = typeof ctx.get === 'function' ? ctx.get('workingDirectory') : undefined
  if (workingDirectory !== undefined && typeof workingDirectory.host === 'function') {
    const host = workingDirectory.host(session)
    if (host !== undefined) {
      throw new FileManagerError('unsupported-host', 'this session uses a remote execution host')
    }
  }
  let cwd
  if (workingDirectory !== undefined && typeof workingDirectory.get === 'function') {
    try {
      cwd = workingDirectory.get(session)
    } catch {
      // Fall through to the immutable header; the operation reports a missing
      // directory through the filesystem fence when that is absent too.
    }
  }
  if (typeof cwd !== 'string' || cwd === '') cwd = session.header?.cwd
  if (typeof cwd !== 'string' || cwd === '') {
    throw new FileManagerError('not-found', `session "${sessionId}" has no working directory`)
  }
  return cwd
}

/**
 * Build the API dispatch table for one Host context.
 * @param ctx - Host plugin context.
 * @returns method name to handler.
 */
function buildApi(ctx) {
  const scopeOf = (payload) => {
    const sessionId = requireString(payload, 'sessionId')
    return { sessionId, cwd: sessionWorkspaceOf(ctx, sessionId) }
  }
  return {
    'fs.remove': async (payload) => {
      const { cwd } = scopeOf(payload)
      return removeEntry(cwd, requireString(payload, 'path'))
    },
    'fs.rename': async (payload) => {
      const { cwd } = scopeOf(payload)
      return renameEntry(cwd, requireString(payload, 'path'), requireString(payload, 'newName'))
    },
    'fs.mkdir': async (payload) => {
      const { cwd } = scopeOf(payload)
      return createDirectory(cwd, requireString(payload, 'path'), requireString(payload, 'name'))
    },
    'fs.createFile': async (payload) => {
      const { cwd } = scopeOf(payload)
      return createFile(cwd, requireString(payload, 'path'), requireString(payload, 'name'))
    },
  }
}

/**
 * Create the `/file-manager/api` request handler.
 *
 * Exported so the Host half can be verified by driving the real handler with
 * synthetic requests. WebServer's required-auth route policy admits the
 * browser request before this handler runs.
 * @param ctx - Host plugin context.
 * @returns a Node request handler.
 */
export function createApiHandler(ctx) {
  const api = buildApi(ctx)
  return async (req, res) => {
    if (req.method !== 'POST') {
      writeError(res, new FileManagerError('method-error', 'method not allowed', 405))
      return
    }
    const pathname = new URL(req.url ?? '/', 'http://dsh.internal').pathname
    const method = pathname.startsWith(`${API_PREFIX}/`) ? pathname.slice(API_PREFIX.length + 1) : undefined
    if (method === undefined || method === '' || method.includes('/')) {
      writeError(res, new FileManagerError('unknown-method', 'unknown file-manager API method', 404))
      return
    }
    try {
      const handler = api[method]
      if (handler === undefined) {
        throw new FileManagerError('unknown-method', `unknown file-manager API method "${method}"`, 404)
      }
      const payload = await readJsonBody(req)
      writeOk(res, await handler(payload))
    } catch (error) {
      writeError(res, error)
    }
  }
}

/**
 * Plugin body: mount the authenticated JSON route.
 * @param ctx - Host plugin context.
 */
export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: API_PREFIX,
    handler: createApiHandler(ctx),
    auth: 'required',
  }), 'dsh-file-manager: /file-manager/api routes')
}
