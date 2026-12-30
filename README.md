# dsh-file-manager

File-management actions for the native right-sidebar file tree of DeepSeek Harness.

## What it adds

- **File menu:** Rename and Delete.
- **Folder menu:** New file, New folder, Rename, and Delete for folders inside the Session workspace. The workspace root offers New file and New folder; Rename and Delete are hidden there. New file creates an empty file.
- All destructive operations use a confirmation dialog; creating an entry and rename use a name dialog. Successful operations are confirmed by a toast, and the normal file tree refreshes from its existing directory watches.

The file actions appear for right-sidebar file rows, search results, and the path label in a file preview. Chat file links, tool rows, and deliverables use the same `file` menu target without a pane identity and are left unchanged. Because the directory menu target carries no source marker, a folder inside the workspace may also show these entries (and the workspace root may show New file and New folder) where another view offers the same `directory` target.

## New file and folder at the workspace root

The native tree has no row for the root itself. Root files and folders can be created from the directory menu of a workspace-root path (for example the Files page's root path label or the Session project row). To create an entry beside a preview when the navigator is open, switch to the Files page first and use its root path menu. Root rename and delete are intentionally not offered: the root path can also be opened from other directory menus, and modifying or deleting the workspace root itself is refused by the Host.

## Safety and limitations

- Delete is permanent; there is no trash or undo. Deleting a folder removes everything inside it.
- Actions only apply inside the Session's local workspace. Sessions using a remote execution host are refused.
- A symbolic link is renamed or deleted as a link. Intermediate symlinks that resolve outside the workspace are refused. The workspace root cannot be renamed or deleted.
- The native search results are a snapshot; rerun the search or reload the Files page after a mutation. Open preview tabs keep their old address after a file is renamed or deleted.
- A mutation request gives up after 30 seconds and reports that the change may still be in progress; check the tree before retrying.
- The plugin does not expose model tools or write Session events.

## Install

Requires DSH `^0.3.0-rc.4`. Build the browser bundle, then install this directory as a bundle through **Plugins → Add plugin** or:

```sh
npm install
npm run build
```

Install the absolute package directory with the `plugin_manager` tool (`install_bundle`) or the Plugins page. The bundle row is `file-manager`; the package name is `dsh-file-manager`.

## Host API

`POST /file-manager/api/<method>`, authenticated like other Host routes:

| Method | Body | Result |
| --- | --- | --- |
| `fs.remove` | `{ sessionId, path }` | `{ path }` |
| `fs.rename` | `{ sessionId, path, newName }` | `{ path, newPath }` |
| `fs.mkdir` | `{ sessionId, path, name }` | `{ path }` |
| `fs.createFile` | `{ sessionId, path, name }` | `{ path }` |

The Host resolves the Session's effective working directory, confines the operation to it, and returns `{ ok: true, value }` or `{ ok: false, error: { code, message } }`. Error codes are `bad-request`, `not-found`, `forbidden`, `permission-denied`, `conflict`, `unsupported-host`, `method-error`, `unknown-method`, `fs-error`, and `internal`.

## Development

```sh
npm test
npm run build
```

`npm run build` emits `lib/client.js` in the browser module-loader envelope (`window.__ModuleLoader__.load`, package id `dsh-file-manager`) with React, ReactDOM, and the JSX runtime left external.
