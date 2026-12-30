/**
 * Workspace-scoped file mutations for the right-sidebar file manager.
 *
 * The operations use the Host-local filesystem directly: the `fs` service
 * contract has no directory delete, directory rename, or mkdir, so this plugin
 * implements its own workspace fence. Every target is confined to the Session
 * workspace by resolving its parent through symlinks and requiring that parent
 * to stay inside the workspace. The final entry is inspected with lstat and is
 * never followed: deleting or renaming a symbolic link acts on the link itself.
 */
import { lstat, mkdir, realpath, rename, rm, stat, unlink, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { FileManagerError, messageOf } from './wire.js'

/**
 * Whether `target` lies under `base` (or equals it), tolerant of separator
 * style and — on Windows, where the filesystem is case-insensitive — of letter
 * case.
 * @param base - containing path.
 * @param target - candidate path.
 * @param platform - filesystem semantics; injectable so both branches are testable.
 * @returns whether `target` is `base` or a descendant of it.
 */
export function isWithin(base, target, platform = process.platform) {
  const normalize = value => value.replace(/[\\/]+/g, '/').replace(/\/$/, '')
  const from = normalize(base)
  const to = normalize(target)
  if (platform === 'win32') {
    const lowerBase = from.toLowerCase()
    const lowerTarget = to.toLowerCase()
    return lowerTarget === lowerBase || lowerTarget.startsWith(`${lowerBase}/`)
  }
  return to === from || to.startsWith(`${from}/`)
}

/**
 * Validate a single new path component (a file or folder name).
 * @param name - caller-supplied name.
 * @returns the unchanged name when valid.
 */
export function validateName(name) {
  if (typeof name !== 'string' || name.length === 0 || name.trim() === '') {
    throw new FileManagerError('bad-request', 'name must not be empty')
  }
  if (name === '.' || name === '..') {
    throw new FileManagerError('bad-request', 'name must not be "." or ".."')
  }
  if (/[\\/\0]/.test(name)) {
    throw new FileManagerError('bad-request', 'name must not contain path separators or NUL')
  }
  if (Buffer.byteLength(name, 'utf8') > 255) {
    throw new FileManagerError('bad-request', 'name must not exceed 255 UTF-8 bytes')
  }
  return name
}

/**
 * Resolve a client path in the workspace namespace. Absolute paths stay as
 * given; relative paths resolve against the Session's working directory.
 * @param workspaceRoot - Session working directory.
 * @param targetPath - client-supplied path.
 * @returns an absolute path.
 */
export function absolutize(workspaceRoot, targetPath) {
  return isAbsolute(targetPath) ? resolve(targetPath) : resolve(workspaceRoot, targetPath)
}

/**
 * Map a Node filesystem failure to the API's stable error codes.
 * @param error - thrown value.
 * @param context - optional operation detail prepended to the message.
 * @returns a {@link FileManagerError}.
 */
export function mapFsError(error, context = '') {
  if (error instanceof FileManagerError) return error
  const code = error !== null && typeof error === 'object' ? error.code : undefined
  const detail = messageOf(error)
  const message = context === '' ? detail : `${context}: ${detail}`
  if (code === 'ENOENT' || code === 'ENOTDIR') return new FileManagerError('not-found', message)
  if (code === 'EACCES' || code === 'EPERM') return new FileManagerError('permission-denied', message)
  if (code === 'EEXIST' || code === 'ENOTEMPTY' || code === 'EBUSY') return new FileManagerError('conflict', message)
  return new FileManagerError('fs-error', message)
}

/** @param workspaceRoot - Session working directory. @returns its canonical path. */
async function resolveRoot(workspaceRoot) {
  if (typeof workspaceRoot !== 'string' || workspaceRoot === '' || !isAbsolute(workspaceRoot)) {
    throw new FileManagerError('bad-request', 'working directory must be an absolute path')
  }
  try {
    return await realpath(workspaceRoot)
  } catch (error) {
    throw mapFsError(error, `cannot resolve workspace "${workspaceRoot}"`)
  }
}

/**
 * Resolve an existing entry's canonical parent, keeping its final component
 * unresolved so a symbolic link is handled as the link itself.
 * @param rootReal - canonical workspace root.
 * @param workspaceRoot - Session working directory.
 * @param targetPath - client-supplied target path.
 * @returns the entry path, its final name, and its canonical parent.
 */
async function locateEntry(rootReal, workspaceRoot, targetPath) {
  if (typeof targetPath !== 'string' || targetPath === '') {
    throw new FileManagerError('bad-request', 'missing or invalid "path"')
  }
  const absolute = absolutize(workspaceRoot, targetPath)
  const name = basename(absolute)
  if (name === '' || name === '.' || name === '..' || resolve(absolute) === resolve(rootReal)) {
    throw new FileManagerError('forbidden', 'the workspace root cannot be modified')
  }
  const parent = dirname(absolute)
  let parentReal
  try {
    parentReal = await realpath(parent)
  } catch (error) {
    throw mapFsError(error, `cannot resolve parent of "${absolute}"`)
  }
  if (!isWithin(rootReal, parentReal)) {
    throw new FileManagerError('forbidden', `path "${absolute}" is outside the workspace`)
  }
  const entry = join(parentReal, name)
  if (resolve(entry) === resolve(rootReal)) {
    throw new FileManagerError('forbidden', 'the workspace root cannot be modified')
  }
  return { absolute, entry, name, parentReal }
}

/**
 * Whether two lstat results name the same filesystem entry. Used to allow a
 * case-only rename on a case-insensitive filesystem without ever replacing a
 * different existing entry.
 * @param left - one stat result.
 * @param right - the other stat result.
 * @returns whether identity metadata matches.
 */
function sameEntry(left, right) {
  return left.dev !== undefined && right.dev !== undefined
    && left.ino !== undefined && right.ino !== undefined
    && left.dev !== 0 && left.ino !== 0
    && left.dev === right.dev && left.ino === right.ino
}

/**
 * Delete a regular file, symbolic link, or directory (recursively).
 * @param workspaceRoot - Session working directory.
 * @param targetPath - client-supplied target path.
 * @returns the canonical removed path.
 */
export async function removeEntry(workspaceRoot, targetPath) {
  const rootReal = await resolveRoot(workspaceRoot)
  const located = await locateEntry(rootReal, workspaceRoot, targetPath)
  let info
  try {
    info = await lstat(located.entry)
  } catch (error) {
    throw mapFsError(error, `cannot inspect "${located.absolute}"`)
  }
  try {
    if (info.isDirectory() && !info.isSymbolicLink()) {
      await rm(located.entry, { recursive: true, force: false })
    } else {
      await unlink(located.entry)
    }
  } catch (error) {
    throw mapFsError(error, `cannot delete "${located.absolute}"`)
  }
  return { path: located.entry }
}

/**
 * Rename one entry inside its existing parent directory. Existing destinations
 * are refused unless they name the same entry (case-only rename); the workspace
 * root cannot be renamed.
 * @param workspaceRoot - Session working directory.
 * @param targetPath - client-supplied target path.
 * @param newName - new single-component name.
 * @returns the old and new canonical paths.
 */
export async function renameEntry(workspaceRoot, targetPath, newName) {
  validateName(newName)
  const rootReal = await resolveRoot(workspaceRoot)
  const located = await locateEntry(rootReal, workspaceRoot, targetPath)
  let source
  try {
    source = await lstat(located.entry)
  } catch (error) {
    throw mapFsError(error, `cannot inspect "${located.absolute}"`)
  }
  if (newName === located.name) return { path: located.entry, newPath: located.entry }
  // parentReal is inside the workspace and newName has no separators, so the
  // destination stays inside the workspace as well.
  const destination = join(located.parentReal, newName)
  try {
    const existing = await lstat(destination)
    if (!sameEntry(source, existing)) {
      throw new FileManagerError('conflict', `"${newName}" already exists`)
    }
  } catch (error) {
    if (error instanceof FileManagerError) throw error
    if (error?.code !== 'ENOENT') throw mapFsError(error, `cannot inspect "${destination}"`)
  }
  try {
    await rename(located.entry, destination)
  } catch (error) {
    throw mapFsError(error, `cannot rename "${located.absolute}"`)
  }
  return { path: located.entry, newPath: destination }
}

/**
 * Resolve an existing parent directory inside the workspace.
 * @param workspaceRoot - Session working directory.
 * @param parentPath - client-supplied parent directory path (the workspace root is allowed).
 * @returns the canonical parent path and its lexical spelling.
 */
async function resolveParentDirectory(workspaceRoot, parentPath) {
  if (typeof parentPath !== 'string' || parentPath === '') {
    throw new FileManagerError('bad-request', 'missing or invalid "path"')
  }
  const rootReal = await resolveRoot(workspaceRoot)
  const absolute = absolutize(workspaceRoot, parentPath)
  let parentReal
  try {
    parentReal = await realpath(absolute)
  } catch (error) {
    throw mapFsError(error, `cannot resolve "${absolute}"`)
  }
  if (!isWithin(rootReal, parentReal)) {
    throw new FileManagerError('forbidden', `path "${absolute}" is outside the workspace`)
  }
  let parentInfo
  try {
    parentInfo = await stat(parentReal)
  } catch (error) {
    throw mapFsError(error, `cannot inspect "${absolute}"`)
  }
  if (!parentInfo.isDirectory()) {
    throw new FileManagerError('bad-request', `"${absolute}" is not a directory`)
  }
  return { absolute, parentReal }
}

/**
 * Create one directory in an existing directory inside the workspace.
 * @param workspaceRoot - Session working directory.
 * @param parentPath - client-supplied parent directory path (the workspace root is allowed).
 * @param name - new single-component folder name.
 * @returns the canonical created path.
 */
export async function createDirectory(workspaceRoot, parentPath, name) {
  validateName(name)
  const { parentReal } = await resolveParentDirectory(workspaceRoot, parentPath)
  const destination = join(parentReal, name)
  try {
    await lstat(destination)
    throw new FileManagerError('conflict', `"${name}" already exists`)
  } catch (error) {
    if (error instanceof FileManagerError) throw error
    if (error?.code !== 'ENOENT') throw mapFsError(error, `cannot inspect "${destination}"`)
  }
  try {
    await mkdir(destination)
  } catch (error) {
    throw mapFsError(error, `cannot create "${destination}"`)
  }
  return { path: destination }
}

/**
 * Create one empty regular file in an existing directory inside the workspace.
 * Exclusive creation prevents overwriting any existing entry, including a
 * symbolic link at the destination.
 * @param workspaceRoot - Session working directory.
 * @param parentPath - client-supplied parent directory path (the workspace root is allowed).
 * @param name - new single-component file name.
 * @returns the canonical created path.
 */
export async function createFile(workspaceRoot, parentPath, name) {
  validateName(name)
  const { parentReal } = await resolveParentDirectory(workspaceRoot, parentPath)
  const destination = join(parentReal, name)
  try {
    await writeFile(destination, '', { flag: 'wx' })
  } catch (error) {
    if (error?.code === 'EEXIST') {
      throw new FileManagerError('conflict', `"${name}" already exists`)
    }
    throw mapFsError(error, `cannot create "${destination}"`)
  }
  return { path: destination }
}
