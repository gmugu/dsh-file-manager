# dsh-file-manager

为 DeepSeek Harness 右侧栏原生文件树提供文件管理操作。

## 功能

- **文件右键菜单：** 重命名、删除。
- **文件夹右键菜单：** 对当前 Session 工作区内的文件夹提供新建文件、新建文件夹、重命名、删除；工作区根目录提供新建文件和新建文件夹，重命名和删除会被隐藏。新建文件会创建一个空文件。
- 删除操作都有确认对话框；新建条目和重命名使用名称输入对话框。成功后弹出提示，普通文件树通过已有的目录监听自动刷新。

文件操作出现在右侧栏文件行、搜索结果以及文件预览的路径标签上。聊天里的文件链接、工具行和交付物虽然共用同一个 `file` 菜单 target，但没有 pane 身份，因此不受影响。由于目录菜单 target 不携带来源标记，其他界面中位于工作区内的目录也可能出现这些菜单项；工作区根目录则可能出现“新建文件”和“新建文件夹”。

## 在工作区根目录新建文件/文件夹

原生文件树没有“根目录行”。根目录新建文件/文件夹通过代表工作区根目录的目录右键菜单完成（例如文件页的根路径标签或 Session 项目行）。预览旁打开导航树时，需要先切到文件页再对其根路径使用右键菜单。根目录不提供重命名和删除：根路径也可能出现在其他目录菜单中，而且 Host 会拒绝重命名或删除工作区根目录本身。

## 安全与限制

- 删除是永久删除，没有回收站或撤销；删除文件夹会连同其中所有内容一起删除。
- 操作仅作用于当前 Session 的本地工作区；使用远程执行主机的 Session 会被拒绝。
- 符号链接按链接本身重命名或删除；中间路径经过指向工作区外的符号链接时会拒绝。工作区根目录不能重命名或删除。
- 原生搜索结果是一份快照，变更后需重新搜索或重载文件页；已打开的文件预览标签在文件重命名或删除后仍保留旧地址。
- 变更请求在 30 秒后超时，并提示操作可能仍在进行；重试前请先检查文件树。
- 插件不提供模型工具，也不写入 Session 事件。

## 安装

需要 DSH `^0.3.0-rc.4`。先构建浏览器产物，再通过插件页的“添加插件”或以下命令构建：

```sh
npm install
npm run build
```

用 `plugin_manager` 工具的 `install_bundle` 安装本目录的绝对路径，或在插件页按目录安装。bundle 行为 `file-manager`，包名为 `dsh-file-manager`。

## Host API

`POST /file-manager/api/<method>`，与其他 Host 路由一样需要认证：

| 方法 | 请求体 | 返回值 |
| --- | --- | --- |
| `fs.remove` | `{ sessionId, path }` | `{ path }` |
| `fs.rename` | `{ sessionId, path, newName }` | `{ path, newPath }` |
| `fs.mkdir` | `{ sessionId, path, name }` | `{ path }` |
| `fs.createFile` | `{ sessionId, path, name }` | `{ path }` |

Host 会解析当前 Session 的有效工作目录，把操作限制在其中，并返回 `{ ok: true, value }` 或 `{ ok: false, error: { code, message } }`。错误码包括 `bad-request`、`not-found`、`forbidden`、`permission-denied`、`conflict`、`unsupported-host`、`method-error`、`unknown-method`、`fs-error` 和 `internal`。

## 开发

```sh
npm test
npm run build
```

`npm run build` 生成的 `lib/client.js` 使用本部署的浏览器模块包装（`window.__ModuleLoader__.load`，包 id 为 `dsh-file-manager`），React、ReactDOM 和 JSX runtime 保持外部依赖。
