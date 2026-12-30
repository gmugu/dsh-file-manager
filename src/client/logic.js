/**
 * Pure client-side helpers for the file-manager menu contributions.
 *
 * These helpers only decide which menu entries apply to a captured target;
 * the Host repeats every path and name check before touching the filesystem.
 * They are import-free so the same functions run in the browser bundle and in
 * Node tests.
 */

const WINDOWS_DRIVE = /^[A-Za-z]:[\\/]/
const WINDOWS_UNC = /^\\\\/

/**
 * Whether a path uses Windows filesystem conventions (drive or UNC root).
 * @param path - absolute path.
 * @returns whether separators are backslash-compatible and names ignore case.
 */
export function isWindowsPath(path) {
  return WINDOWS_DRIVE.test(path) || WINDOWS_UNC.test(path)
}

/**
 * Normalize one absolute path for comparison without touching the filesystem.
 * @param path - absolute path.
 * @param windows - use Windows separator and root rules.
 * @returns the collapsed path with trailing separators removed except its root.
 */
function normalizeAbsolute(path, windows) {
  let value = windows ? path.replace(/\\/g, '/') : path
  let prefix = ''
  if (windows) {
    if (/^[A-Za-z]:\//.test(value)) {
      prefix = value.slice(0, 3)
      value = value.slice(3)
    } else if (value.startsWith('//')) {
      prefix = '//'
      value = value.slice(2)
    } else if (value.startsWith('/')) {
      prefix = '/'
      value = value.slice(1)
    }
  } else if (value.startsWith('/')) {
    prefix = '/'
    value = value.slice(1)
  }
  const segments = []
  for (const segment of value.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') {
      if (segments.length > 0) segments.pop()
      continue
    }
    segments.push(segment)
  }
  return prefix + segments.join('/')
}

/**
 * Resolve a target path for comparison against a workspace root. Relative
 * targets are interpreted from that root, matching how the Host resolves them.
 * @param root - workspace root.
 * @param target - client target path.
 * @returns the normalized absolute target and root for comparison.
 */
function comparedPaths(root, target) {
  const windows = isWindowsPath(root)
  const normalizedRoot = normalizeAbsolute(root, windows)
  let value = String(target)
  if (windows) value = value.replace(/\\/g, '/')
  const absolute = windows
    ? (/^[A-Za-z]:\//.test(value) || value.startsWith('//') || value.startsWith('/')
      ? value
      : `${normalizedRoot.endsWith('/') ? normalizedRoot : `${normalizedRoot}/`}${value}`)
    : (value.startsWith('/')
      ? value
      : `${normalizedRoot.endsWith('/') ? normalizedRoot : `${normalizedRoot}/`}${value}`)
  const normalizedTarget = normalizeAbsolute(absolute, windows)
  return windows
    ? { root: normalizedRoot.toLowerCase(), target: normalizedTarget.toLowerCase() }
    : { root: normalizedRoot, target: normalizedTarget }
}

/**
 * Whether the target path is the workspace root itself.
 * @param root - workspace root.
 * @param target - client target path.
 * @returns whether both name the same directory.
 */
export function isSamePath(root, target) {
  const compared = comparedPaths(root, target)
  return compared.root === compared.target
}

/**
 * Whether the target path lies at or below the workspace root.
 * @param root - workspace root.
 * @param target - client target path.
 * @returns whether the target is inside the root.
 */
export function isWithinPath(root, target) {
  const compared = comparedPaths(root, target)
  if (compared.root.endsWith('/')) {
    return compared.target === compared.root || compared.target.startsWith(compared.root)
  }
  return compared.target === compared.root || compared.target.startsWith(`${compared.root}/`)
}

/**
 * Validate one new file or folder name on the client before submitting it.
 * @param name - proposed name.
 * @returns an error reason, or undefined when the name passes.
 */
export function validateName(name) {
  if (typeof name !== 'string' || name.length === 0 || name.trim() === '') return 'empty'
  if (name === '.' || name === '..') return 'dots'
  if (/[\\/\0]/.test(name)) return 'separators'
  if (new TextEncoder().encode(name).length > 255) return 'tooLong'
  return undefined
}

/**
 * Read a projected directory string from either list snapshot shape.
 * @param values - projection values.
 * @returns the working directory when present.
 */
function projectedDirectory(values) {
  if (values === null || typeof values !== 'object') return undefined
  const value = Reflect.get(values, 'workingDirectory')
  return typeof value === 'string' && value !== '' ? value : undefined
}

/**
 * Select a Session's working directory from a Session list snapshot, matching
 * the native files package's `selectSessionDirectory` precedence.
 * @param snapshot - `ctx.sessions.list.getSnapshot()` result.
 * @param sessionId - Session identity.
 * @returns the directory, or undefined when unknown.
 */
export function sessionDirectoryFromSnapshot(snapshot, sessionId) {
  return projectedDirectory(snapshot?.projectionsBySession?.[sessionId]?.values)
    ?? projectedDirectory(snapshot?.byId?.[sessionId]?.projectionValues)
    ?? (typeof snapshot?.byId?.[sessionId]?.cwd === 'string' && snapshot.byId[sessionId].cwd !== ''
      ? snapshot.byId[sessionId].cwd
      : undefined)
}

/**
 * Read a Session's working directory from the Client's Session list.
 * @param sessions - injected Sessions service.
 * @param sessionId - Session identity.
 * @returns the directory, or undefined when the list is not ready.
 */
export function sessionDirectory(sessions, sessionId) {
  const list = sessions?.list
  const snapshot = list !== undefined && typeof list.getSnapshot === 'function' ? list.getSnapshot() : undefined
  return sessionDirectoryFromSnapshot(snapshot, sessionId)
}

/**
 * The display name (final component) of a path.
 * @param path - path string.
 * @returns the final name, or an empty string.
 */
export function baseName(path) {
  if (typeof path !== 'string') return ''
  const trimmed = path.replace(/[\\/]+$/, '')
  const parts = trimmed.split(/[\\/]/)
  return parts[parts.length - 1] ?? ''
}

/**
 * Menu entries for a captured `file` target.
 * @param target - file target value.
 * @param cwd - current Session working directory.
 * @returns action kinds in display order.
 */
export function fileMenuKinds(target, cwd) {
  if (target === null || typeof target !== 'object') return []
  if (typeof target.path !== 'string' || target.path === '') return []
  // Chat links, tool rows, and deliverables use the same file target without a
  // pane identity; the right sidebar supplies it.
  if (target.paneId === undefined || target.paneId === null) return []
  if (typeof cwd !== 'string' || cwd === '') return []
  if (!isWithinPath(cwd, target.path)) return []
  return ['rename', 'delete']
}

/**
 * Menu entries for a captured `directory` target.
 * @param target - directory target value.
 * @param cwd - current Session working directory.
 * @returns action kinds in display order.
 */
export function directoryMenuKinds(target, cwd) {
  if (target === null || typeof target !== 'object') return []
  if (typeof target.path !== 'string' || target.path === '') return []
  if (typeof cwd !== 'string' || cwd === '') return []
  if (!isWithinPath(cwd, target.path)) return []
  // The workspace root has no tree row, but its path label also carries this
  // generic directory target. Root Rename and Delete stay unavailable.
  if (isSamePath(cwd, target.path)) return ['newFile', 'newFolder']
  return ['newFile', 'newFolder', 'rename', 'delete']
}

const ERROR_KEYS = {
  'bad-request': 'error.badRequest',
  'not-found': 'error.notFound',
  forbidden: 'error.forbidden',
  'permission-denied': 'error.permission',
  conflict: 'error.conflict',
  'unsupported-host': 'error.unsupportedHost',
  'fs-error': 'error.fs',
  network: 'error.network',
  timeout: 'error.timeout',
  'method-error': 'error.generic',
  'unknown-method': 'error.generic',
  internal: 'error.generic',
}

/**
 * Map a Host or transport failure code to a localized message key.
 * @param error - thrown API error or unknown value.
 * @returns the locale key suffix under the `error.` prefix.
 */
export function errorMessageKey(error) {
  const code = error !== null && typeof error === 'object' ? error.code : undefined
  return ERROR_KEYS[code] ?? 'error.generic'
}

/**
 * Whether a failure is field-level or operation-level feedback.
 * @param error - thrown API error or unknown value.
 * @returns `field` for validation-shaped failures, otherwise `operation`.
 */
export function errorKind(error) {
  const code = error !== null && typeof error === 'object' ? error.code : undefined
  return code === 'bad-request' || code === 'conflict' ? 'field' : 'operation'
}

const NAME_ERROR_KEYS = {
  empty: 'error.nameEmpty',
  dots: 'error.nameDots',
  separators: 'error.nameSeparators',
  tooLong: 'error.nameTooLong',
}

/**
 * Map a client-side name validation reason to a localized message key.
 * @param reason - `validateName` result.
 * @returns the locale key.
 */
export function nameErrorMessageKey(reason) {
  return NAME_ERROR_KEYS[reason] ?? 'error.nameEmpty'
}
