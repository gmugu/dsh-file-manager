/**
 * The Client half's calls to the Host's /file-manager/api route.
 *
 * Requests resolve against document.baseURI so deployments mounted under a
 * public path prefix keep the same route. Errors carry the Host's stable code
 * for localized presentation in the dialog.
 */

/** One file-manager API failure with the Host's machine-readable code. */
export class FileManagerApiError extends Error {
  /**
   * @param code - Host error code or `network`/`internal`.
   * @param message - detail for fallback presentation.
   */
  constructor(code, message) {
    super(message)
    this.name = 'FileManagerApiError'
    this.code = code
  }
}

/** Longest a mutation request may hold the modal before it becomes recoverable. */
const REQUEST_TIMEOUT_MS = 30_000

/**
 * Build an API method URL relative to the page's base.
 * @param method - API method name.
 * @returns the absolute URL.
 */
function apiUrl(method) {
  const base = typeof document === 'undefined' ? undefined : document.baseURI
  if (typeof base !== 'string' || base === '') return `/file-manager/api/${method}`
  return new URL(`file-manager/api/${method}`, base).href
}

/**
 * POST one method and unwrap its envelope.
 * @param method - API method name.
 * @param payload - request body.
 * @returns the response value.
 */
async function call(method, payload) {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, REQUEST_TIMEOUT_MS)
  try {
    let response
    try {
      response = await fetch(apiUrl(method), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      })
    } catch (error) {
      if (controller.signal.aborted) throw new FileManagerApiError('timeout', 'request timed out')
      throw new FileManagerApiError('network', error instanceof Error ? error.message : String(error))
    }
    let body
    try {
      body = await response.json()
    } catch {
      if (controller.signal.aborted) throw new FileManagerApiError('timeout', 'request timed out')
      throw new FileManagerApiError('internal', `invalid response (${response.status})`)
    }
    if (body?.ok === true) return body.value
    const code = typeof body?.error?.code === 'string' ? body.error.code : 'internal'
    const message = typeof body?.error?.message === 'string' ? body.error.message : `request failed (${response.status})`
    throw new FileManagerApiError(code, message)
  } finally {
    clearTimeout(timer)
  }
}

export const api = {
  /**
   * Delete a file, symbolic link, or directory.
   * @param sessionId - owning Session identity.
   * @param path - target path.
   */
  remove: (sessionId, path) => call('fs.remove', { sessionId, path }),
  /**
   * Rename one entry in place.
   * @param sessionId - owning Session identity.
   * @param path - target path.
   * @param newName - new single-component name.
   */
  rename: (sessionId, path, newName) => call('fs.rename', { sessionId, path, newName }),
  /**
   * Create a folder inside an existing directory.
   * @param sessionId - owning Session identity.
   * @param path - parent directory path.
   * @param name - new folder name.
   */
  mkdir: (sessionId, path, name) => call('fs.mkdir', { sessionId, path, name }),
  /**
   * Create an empty file inside an existing directory.
   * @param sessionId - owning Session identity.
   * @param path - parent directory path.
   * @param name - new file name.
   */
  createFile: (sessionId, path, name) => call('fs.createFile', { sessionId, path, name }),
}
