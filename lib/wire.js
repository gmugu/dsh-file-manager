/**
 * Wire helpers for the /file-manager JSON API: bounded body reading, response
 * writing, and the shared error envelope.
 *
 * Every API method returns `{ ok: true, value }` on success and
 * `{ ok: false, error: { code, message } }` (HTTP status matching the code)
 * on failure. The Host route is mounted with `auth: 'required'`, so the
 * transport admits requests before these helpers ever run.
 */

/** Machine-readable error codes of the file-manager API. */
export const ERROR_CODES = [
  'bad-request',
  'not-found',
  'forbidden',
  'permission-denied',
  'conflict',
  'unsupported-host',
  'method-error',
  'unknown-method',
  'fs-error',
  'internal',
]

/** Default status for each code. */
const STATUS = {
  'bad-request': 400,
  'not-found': 404,
  'forbidden': 403,
  'permission-denied': 403,
  'conflict': 409,
  'unsupported-host': 400,
  'method-error': 405,
  'unknown-method': 404,
  'fs-error': 500,
  'internal': 500,
}

/** One API failure with its wire code and HTTP status. */
export class FileManagerError extends Error {
  /**
   * @param code - machine-readable code from {@link ERROR_CODES}.
   * @param message - human-readable detail.
   * @param status - HTTP status; defaults to the code's standard status.
   */
  constructor(code, message, status = STATUS[code] ?? 500) {
    super(message)
    this.name = 'FileManagerError'
    this.code = code
    this.status = status
  }
}

/** Request body bound (defense against unbounded reads). */
const MAX_BODY_BYTES = 64 << 10

/**
 * Read and parse the bounded JSON request body.
 * @param req - Node request stream.
 * @returns the parsed JSON value, or `{}` for an empty body.
 */
export async function readJsonBody(req) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk)
    total += buffer.length
    if (total > MAX_BODY_BYTES) {
      throw new FileManagerError('bad-request', 'request body too large')
    }
    chunks.push(buffer)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  if (text.trim() === '') return {}
  try {
    return JSON.parse(text)
  } catch {
    throw new FileManagerError('bad-request', 'request body is not valid JSON')
  }
}

/**
 * Write a JSON response.
 * @param res - Node response.
 * @param status - HTTP status.
 * @param body - JSON-serializable body.
 */
export function writeJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

/**
 * Write the success envelope.
 * @param res - Node response.
 * @param value - method result.
 */
export function writeOk(res, value) {
  writeJson(res, 200, { ok: true, value })
}

/**
 * Write the failure envelope for a thrown value.
 * @param res - Node response.
 * @param error - known API error or an unexpected exception.
 */
export function writeError(res, error) {
  if (error instanceof FileManagerError) {
    writeJson(res, error.status, { ok: false, error: { code: error.code, message: error.message } })
    return
  }
  const message = error instanceof Error ? error.message : String(error)
  writeJson(res, 500, { ok: false, error: { code: 'internal', message } })
}

/**
 * Narrow an unknown payload field to a non-empty string, or throw.
 * @param payload - parsed request body.
 * @param key - field name.
 * @returns the non-empty string value.
 */
export function requireString(payload, key) {
  const value = payload?.[key]
  if (typeof value !== 'string' || value === '') {
    throw new FileManagerError('bad-request', `missing or invalid "${key}"`)
  }
  return value
}

/**
 * Human text of an unknown thrown value.
 * @param error - unknown failure.
 * @returns message text.
 */
export function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}
