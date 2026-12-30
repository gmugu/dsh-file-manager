window.__ModuleLoader__.load({
	id: "dsh-file-manager",
	factory: function (require) {
		var module = { exports: {} };
		var exports = module.exports;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.jsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);

// src/client/Dialog.jsx
var import_react = require("react");
var import_react_dom = require("react-dom");

// src/client/api.js
var FileManagerApiError = class extends Error {
  /**
   * @param code - Host error code or `network`/`internal`.
   * @param message - detail for fallback presentation.
   */
  constructor(code, message) {
    super(message);
    this.name = "FileManagerApiError";
    this.code = code;
  }
};
var REQUEST_TIMEOUT_MS = 3e4;
function apiUrl(method) {
  const base = typeof document === "undefined" ? void 0 : document.baseURI;
  if (typeof base !== "string" || base === "") return `/file-manager/api/${method}`;
  return new URL(`file-manager/api/${method}`, base).href;
}
async function call(method, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  try {
    let response;
    try {
      response = await fetch(apiUrl(method), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
    } catch (error) {
      if (controller.signal.aborted) throw new FileManagerApiError("timeout", "request timed out");
      throw new FileManagerApiError("network", error instanceof Error ? error.message : String(error));
    }
    let body;
    try {
      body = await response.json();
    } catch {
      if (controller.signal.aborted) throw new FileManagerApiError("timeout", "request timed out");
      throw new FileManagerApiError("internal", `invalid response (${response.status})`);
    }
    if (body?.ok === true) return body.value;
    const code = typeof body?.error?.code === "string" ? body.error.code : "internal";
    const message = typeof body?.error?.message === "string" ? body.error.message : `request failed (${response.status})`;
    throw new FileManagerApiError(code, message);
  } finally {
    clearTimeout(timer);
  }
}
var api = {
  /**
   * Delete a file, symbolic link, or directory.
   * @param sessionId - owning Session identity.
   * @param path - target path.
   */
  remove: (sessionId, path) => call("fs.remove", { sessionId, path }),
  /**
   * Rename one entry in place.
   * @param sessionId - owning Session identity.
   * @param path - target path.
   * @param newName - new single-component name.
   */
  rename: (sessionId, path, newName) => call("fs.rename", { sessionId, path, newName }),
  /**
   * Create a folder inside an existing directory.
   * @param sessionId - owning Session identity.
   * @param path - parent directory path.
   * @param name - new folder name.
   */
  mkdir: (sessionId, path, name) => call("fs.mkdir", { sessionId, path, name }),
  /**
   * Create an empty file inside an existing directory.
   * @param sessionId - owning Session identity.
   * @param path - parent directory path.
   * @param name - new file name.
   */
  createFile: (sessionId, path, name) => call("fs.createFile", { sessionId, path, name })
};

// src/client/dialog-store.js
function createDialogStore() {
  let current = null;
  let sequence = 0;
  const listeners = /* @__PURE__ */ new Set();
  const publish = () => {
    for (const listener of [...listeners]) listener();
  };
  return {
    /**
     * Open a dialog, replacing any current one.
     * @param dialog - type, Session, path, and initial name.
     */
    open(dialog) {
      current = { ...dialog, id: ++sequence };
      publish();
    },
    /**
     * Close the dialog, optionally only when a specific occurrence is current.
     * @param id - occurrence id captured when the action started.
     */
    close(id) {
      if (current === null) return;
      if (id !== void 0 && current.id !== id) return;
      current = null;
      publish();
    },
    /** @param listener - called after every change. @returns unsubscribe. */
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** @returns the current dialog or null. */
    getSnapshot() {
      return current;
    }
  };
}
var dialogStore = createDialogStore();

// src/client/icons.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var shared = {
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.25,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true"
};
function RenameIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { ...shared, width: "16", height: "16", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M2.5 13.5l.6-2.5L10.9 3.2a1.2 1.2 0 0 1 1.7 0l.2.2a1.2 1.2 0 0 1 0 1.7L5 12.9l-2.5.6Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9.6 4.5l1.9 1.9" })
  ] });
}
function DeleteIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { ...shared, width: "16", height: "16", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 5h10" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 5V3.7h4V5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4.5 5l.5 8h6l.5-8" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6.5 7.5v3.2M9.5 7.5v3.2" })
  ] });
}
function NewFolderIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { ...shared, width: "16", height: "16", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M2 5c0-.55.45-1 1-1h2.8l1.3 1.5H13c.55 0 1 .45 1 1V12c0 .55-.45 1-1 1H3c-.55 0-1-.45-1-1V5Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 7.2v3.1M6.45 8.75h3.1" })
  ] });
}
function NewFileIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { ...shared, width: "16", height: "16", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4.2 2.5h4.4l2.9 2.9v8.1H4.2V2.5Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8.6 2.5v3h2.9" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 7.5v3.1M6.45 9.05h3.1" })
  ] });
}
function CloseIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { ...shared, width: "14", height: "14", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 4l8 8M12 4l-8 8" }) });
}

// src/client/logic.js
var WINDOWS_DRIVE = /^[A-Za-z]:[\\/]/;
var WINDOWS_UNC = /^\\\\/;
function isWindowsPath(path) {
  return WINDOWS_DRIVE.test(path) || WINDOWS_UNC.test(path);
}
function normalizeAbsolute(path, windows) {
  let value = windows ? path.replace(/\\/g, "/") : path;
  let prefix = "";
  if (windows) {
    if (/^[A-Za-z]:\//.test(value)) {
      prefix = value.slice(0, 3);
      value = value.slice(3);
    } else if (value.startsWith("//")) {
      prefix = "//";
      value = value.slice(2);
    } else if (value.startsWith("/")) {
      prefix = "/";
      value = value.slice(1);
    }
  } else if (value.startsWith("/")) {
    prefix = "/";
    value = value.slice(1);
  }
  const segments = [];
  for (const segment of value.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (segments.length > 0) segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return prefix + segments.join("/");
}
function comparedPaths(root, target) {
  const windows = isWindowsPath(root);
  const normalizedRoot = normalizeAbsolute(root, windows);
  let value = String(target);
  if (windows) value = value.replace(/\\/g, "/");
  const absolute = windows ? /^[A-Za-z]:\//.test(value) || value.startsWith("//") || value.startsWith("/") ? value : `${normalizedRoot.endsWith("/") ? normalizedRoot : `${normalizedRoot}/`}${value}` : value.startsWith("/") ? value : `${normalizedRoot.endsWith("/") ? normalizedRoot : `${normalizedRoot}/`}${value}`;
  const normalizedTarget = normalizeAbsolute(absolute, windows);
  return windows ? { root: normalizedRoot.toLowerCase(), target: normalizedTarget.toLowerCase() } : { root: normalizedRoot, target: normalizedTarget };
}
function isSamePath(root, target) {
  const compared = comparedPaths(root, target);
  return compared.root === compared.target;
}
function isWithinPath(root, target) {
  const compared = comparedPaths(root, target);
  if (compared.root.endsWith("/")) {
    return compared.target === compared.root || compared.target.startsWith(compared.root);
  }
  return compared.target === compared.root || compared.target.startsWith(`${compared.root}/`);
}
function validateName(name) {
  if (typeof name !== "string" || name.length === 0 || name.trim() === "") return "empty";
  if (name === "." || name === "..") return "dots";
  if (/[\\/\0]/.test(name)) return "separators";
  if (new TextEncoder().encode(name).length > 255) return "tooLong";
  return void 0;
}
function projectedDirectory(values) {
  if (values === null || typeof values !== "object") return void 0;
  const value = Reflect.get(values, "workingDirectory");
  return typeof value === "string" && value !== "" ? value : void 0;
}
function sessionDirectoryFromSnapshot(snapshot, sessionId) {
  return projectedDirectory(snapshot?.projectionsBySession?.[sessionId]?.values) ?? projectedDirectory(snapshot?.byId?.[sessionId]?.projectionValues) ?? (typeof snapshot?.byId?.[sessionId]?.cwd === "string" && snapshot.byId[sessionId].cwd !== "" ? snapshot.byId[sessionId].cwd : void 0);
}
function sessionDirectory(sessions, sessionId) {
  const list = sessions?.list;
  const snapshot = list !== void 0 && typeof list.getSnapshot === "function" ? list.getSnapshot() : void 0;
  return sessionDirectoryFromSnapshot(snapshot, sessionId);
}
function baseName(path) {
  if (typeof path !== "string") return "";
  const trimmed = path.replace(/[\\/]+$/, "");
  const parts = trimmed.split(/[\\/]/);
  return parts[parts.length - 1] ?? "";
}
function fileMenuKinds(target, cwd) {
  if (target === null || typeof target !== "object") return [];
  if (typeof target.path !== "string" || target.path === "") return [];
  if (target.paneId === void 0 || target.paneId === null) return [];
  if (typeof cwd !== "string" || cwd === "") return [];
  if (!isWithinPath(cwd, target.path)) return [];
  return ["rename", "delete"];
}
function directoryMenuKinds(target, cwd) {
  if (target === null || typeof target !== "object") return [];
  if (typeof target.path !== "string" || target.path === "") return [];
  if (typeof cwd !== "string" || cwd === "") return [];
  if (!isWithinPath(cwd, target.path)) return [];
  if (isSamePath(cwd, target.path)) return ["newFile", "newFolder"];
  return ["newFile", "newFolder", "rename", "delete"];
}
var ERROR_KEYS = {
  "bad-request": "error.badRequest",
  "not-found": "error.notFound",
  forbidden: "error.forbidden",
  "permission-denied": "error.permission",
  conflict: "error.conflict",
  "unsupported-host": "error.unsupportedHost",
  "fs-error": "error.fs",
  network: "error.network",
  timeout: "error.timeout",
  "method-error": "error.generic",
  "unknown-method": "error.generic",
  internal: "error.generic"
};
function errorMessageKey(error) {
  const code = error !== null && typeof error === "object" ? error.code : void 0;
  return ERROR_KEYS[code] ?? "error.generic";
}
function errorKind(error) {
  const code = error !== null && typeof error === "object" ? error.code : void 0;
  return code === "bad-request" || code === "conflict" ? "field" : "operation";
}
var NAME_ERROR_KEYS = {
  empty: "error.nameEmpty",
  dots: "error.nameDots",
  separators: "error.nameSeparators",
  tooLong: "error.nameTooLong"
};
function nameErrorMessageKey(reason) {
  return NAME_ERROR_KEYS[reason] ?? "error.nameEmpty";
}

// src/client/Dialog.jsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var FOCUSABLE = [
  "button:not([disabled])",
  "input:not([disabled])",
  "textarea:not([disabled])",
  "select:not([disabled])",
  "a[href]",
  '[tabindex="0"]'
].join(", ");
function FileManagerDialog({ t, notify }) {
  const dialog = (0, import_react.useSyncExternalStore)(dialogStore.subscribe, dialogStore.getSnapshot, dialogStore.getSnapshot);
  if (dialog === null) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(DialogBody, { dialog, t, notify }, dialog.id);
}
function errorLine(t, reason) {
  const message = reason instanceof Error && reason.message !== "" ? reason.message : String(reason ?? "");
  return t(errorMessageKey(reason), { message });
}
function restoreLandmarkFocus() {
  if (typeof document === "undefined") return;
  const landmark = document.querySelector("[data-files-page] [data-files-path], [data-textpreview-path], [data-session-panel-project]");
  if (landmark instanceof HTMLElement) landmark.focus({ preventScroll: true });
}
function DialogBody({ dialog, t, notify }) {
  const type = dialog.type;
  const isDelete = type === "delete";
  const [value, setValue] = (0, import_react.useState)(isDelete ? "" : dialog.name ?? "");
  const [error, setError] = (0, import_react.useState)(null);
  const [pending, setPending] = (0, import_react.useState)(false);
  const dialogRef = (0, import_react.useRef)(null);
  const inputRef = (0, import_react.useRef)(null);
  const cancelRef = (0, import_react.useRef)(null);
  const previousFocus = (0, import_react.useRef)(typeof document === "undefined" ? null : document.activeElement);
  const composition = (0, import_react.useRef)({ composing: false, ended: false });
  const titleId = (0, import_react.useId)();
  const inputId = (0, import_react.useId)();
  const errorId = (0, import_react.useId)();
  const name = dialog.name ?? baseName(dialog.path);
  const title = isDelete ? t(dialog.kind === "directory" ? "dialog.deleteDirectoryTitle" : "dialog.deleteFileTitle") : t(type === "rename" ? "dialog.renameTitle" : type === "newFolder" ? "dialog.newFolderTitle" : "dialog.newFileTitle");
  const description = isDelete ? t(dialog.kind === "directory" ? "dialog.deleteDirectoryDescription" : "dialog.deleteFileDescription", { name }) : t(type === "rename" ? "dialog.renameDescription" : type === "newFolder" ? "dialog.newFolderDescription" : "dialog.newFileDescription");
  const confirmLabel = isDelete ? t("dialog.confirmDelete") : t(type === "rename" ? "dialog.confirmRename" : "dialog.confirmCreate");
  (0, import_react.useEffect)(() => {
    const state = composition.current;
    const start = () => {
      state.composing = true;
    };
    const end = () => {
      state.composing = false;
      state.ended = true;
    };
    const release = () => {
      state.ended = false;
    };
    const blur = () => {
      state.composing = false;
      state.ended = false;
    };
    document.addEventListener("compositionstart", start, true);
    document.addEventListener("compositionend", end, true);
    document.addEventListener("keyup", release, true);
    document.defaultView?.addEventListener("blur", blur);
    return () => {
      document.removeEventListener("compositionstart", start, true);
      document.removeEventListener("compositionend", end, true);
      document.removeEventListener("keyup", release, true);
      document.defaultView?.removeEventListener("blur", blur);
    };
  }, []);
  (0, import_react.useEffect)(() => {
    const previous = previousFocus.current;
    const fallback = typeof document === "undefined" ? null : document.querySelector("[data-files-page] [data-files-path], [data-textpreview-path], [data-session-panel-project]");
    if (isDelete) cancelRef.current?.focus();
    else {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
      else if (fallback instanceof HTMLElement && fallback.isConnected) fallback.focus({ preventScroll: true });
      else restoreLandmarkFocus();
    };
  }, [isDelete]);
  (0, import_react.useEffect)(() => {
    if (!pending) return;
    if (isDelete) dialogRef.current?.focus();
    else inputRef.current?.focus();
  }, [pending, isDelete]);
  (0, import_react.useEffect)(() => {
    if (pending || error === null || error.kind !== "field" || isDelete) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [error, pending, isDelete]);
  (0, import_react.useEffect)(() => {
    const keydown = (event) => {
      const state = composition.current;
      const guarded = state.composing || state.ended || event.isComposing || event.keyCode === 229;
      state.ended = false;
      if (event.defaultPrevented || guarded || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key === "Escape" && !event.shiftKey) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat && !pending) dialogStore.close(dialog.id);
        return;
      }
      if (event.key !== "Tab") return;
      const element = dialogRef.current;
      if (element === null) return;
      const items = [...element.querySelectorAll(FOCUSABLE)].filter((item) => item instanceof HTMLElement && !item.hidden);
      const first = items[0] ?? element;
      const last = items[items.length - 1] ?? element;
      const active = document.activeElement;
      const atEdge = event.shiftKey ? active === first : active === last;
      if (active === element || !element.contains(active) || atEdge) {
        event.preventDefault();
        event.stopPropagation();
        const target = event.shiftKey ? last : first;
        target.focus();
      }
    };
    document.addEventListener("keydown", keydown, true);
    return () => {
      document.removeEventListener("keydown", keydown, true);
    };
  }, [pending, dialog.id]);
  const close = () => {
    if (!pending) dialogStore.close(dialog.id);
  };
  const submit = async (event) => {
    event.preventDefault();
    if (pending) return;
    if (!isDelete) {
      const reason = validateName(value);
      if (reason !== void 0) {
        setError({ kind: "field", text: t(nameErrorMessageKey(reason)) });
        if (inputRef.current !== null) {
          inputRef.current.focus();
          inputRef.current.select();
        }
        return;
      }
      if (type === "rename" && value === dialog.name) {
        dialogStore.close(dialog.id);
        return;
      }
    }
    setError(null);
    setPending(true);
    try {
      if (type === "rename") await api.rename(dialog.sessionId, dialog.path, value);
      else if (type === "newFolder") await api.mkdir(dialog.sessionId, dialog.path, value);
      else if (type === "newFile") await api.createFile(dialog.sessionId, dialog.path, value);
      else await api.remove(dialog.sessionId, dialog.path);
      dialogStore.close(dialog.id);
      const changedName = type === "delete" ? name : value;
      notify(t(type === "rename" ? "success.renamed" : type === "newFolder" ? "success.folderCreated" : type === "newFile" ? "success.fileCreated" : "success.deleted", { name: changedName }), true);
    } catch (reason) {
      setPending(false);
      setError({ kind: errorKind(reason), text: errorLine(t, reason) });
    }
  };
  return (0, import_react_dom.createPortal)(/* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dfm-root", role: "presentation", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dfm-mask", "aria-hidden": "true", onClick: close }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "form",
      {
        ref: dialogRef,
        className: "dfm-dialog",
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": titleId,
        "aria-busy": pending || void 0,
        tabIndex: -1,
        noValidate: true,
        onSubmit: submit,
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dfm-content", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dfm-header", children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h2", { id: titleId, className: "dfm-title", children: title }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "dfm-close", "aria-label": t("dialog.close"), onClick: close, disabled: pending, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CloseIcon, {}) })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: "dfm-description", children: description }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: "dfm-path", title: dialog.path, children: dialog.path }),
            (!isDelete || error !== null) && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dfm-body", children: [
              !isDelete && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "dfm-field", htmlFor: inputId, children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dfm-label", children: t("dialog.nameLabel") }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dfm-input-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                  "input",
                  {
                    ref: inputRef,
                    id: inputId,
                    className: "dfm-input",
                    type: "text",
                    value,
                    readOnly: pending,
                    "aria-invalid": error?.kind === "field" || void 0,
                    "aria-describedby": error?.kind === "field" ? errorId : void 0,
                    autoComplete: "off",
                    spellCheck: false,
                    onChange: (event) => {
                      setValue(event.target.value);
                      if (error?.kind === "field") setError(null);
                    }
                  }
                ) })
              ] }),
              error !== null && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { id: errorId, className: "dfm-error", role: "alert", children: error.text })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dfm-footer", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
              "button",
              {
                ref: cancelRef,
                type: "button",
                className: "dfm-button dfm-button-outline",
                onClick: close,
                disabled: pending,
                children: t("dialog.cancel")
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
              "button",
              {
                type: "submit",
                className: `dfm-button dfm-button-primary${isDelete ? " dfm-button-danger" : ""}`,
                disabled: pending,
                children: pending ? t("dialog.working") : confirmLabel
              }
            )
          ] })
        ]
      }
    )
  ] }), document.body);
}

// src/client/locales.js
var NS = "fileManager";
var zh = {
  "menu.rename": "重命名",
  "menu.delete": "删除",
  "menu.newFolder": "新建文件夹",
  "menu.newFile": "新建文件",
  "defaultFolderName": "新建文件夹",
  "defaultFileName": "新建文件",
  "dialog.close": "关闭",
  "dialog.cancel": "取消",
  "dialog.working": "处理中…",
  "dialog.nameLabel": "名称",
  "dialog.renameTitle": "重命名",
  "dialog.renameDescription": "输入新名称：",
  "dialog.newFolderTitle": "新建文件夹",
  "dialog.newFolderDescription": "在当前目录中新建文件夹：",
  "dialog.newFileTitle": "新建文件",
  "dialog.newFileDescription": "在当前目录中新建文件：",
  "dialog.deleteFileTitle": "删除文件",
  "dialog.deleteFileDescription": "将永久删除“{name}”。此操作无法撤销。",
  "dialog.deleteDirectoryTitle": "删除文件夹",
  "dialog.deleteDirectoryDescription": "将永久删除“{name}”。如果它是符号链接，只删除链接本身；否则文件夹及其中的全部内容都会删除。此操作无法撤销。",
  "dialog.confirmRename": "重命名",
  "dialog.confirmCreate": "创建",
  "dialog.confirmDelete": "删除",
  "error.nameEmpty": "名称不能为空。",
  "error.nameDots": "名称不能是 . 或 ..。",
  "error.nameSeparators": "名称不能包含 /、\\ 或空字符。",
  "error.nameTooLong": "名称过长（最多 255 个 UTF-8 字节）。",
  "error.badRequest": "请求无效：{message}",
  "error.notFound": "文件或文件夹已不存在。",
  "error.forbidden": "无法修改工作区之外的内容或工作区根目录。",
  "error.permission": "没有权限执行此操作。",
  "error.conflict": "已存在同名文件或文件夹。",
  "error.unsupportedHost": "当前会话使用远程执行主机，暂不支持此操作。",
  "error.fs": "操作失败：{message}",
  "error.network": "无法连接到 DSH。",
  "error.timeout": "请求超时；操作可能仍在进行，请检查文件树。",
  "error.generic": "操作失败：{message}",
  "success.renamed": "已重命名为“{name}”。",
  "success.deleted": "已删除“{name}”。",
  "success.folderCreated": "已创建文件夹“{name}”。",
  "success.fileCreated": "已创建文件“{name}”。"
};
var en = {
  "menu.rename": "Rename",
  "menu.delete": "Delete",
  "menu.newFolder": "New folder",
  "menu.newFile": "New file",
  "defaultFolderName": "New folder",
  "defaultFileName": "New file",
  "dialog.close": "Close",
  "dialog.cancel": "Cancel",
  "dialog.working": "Working…",
  "dialog.nameLabel": "Name",
  "dialog.renameTitle": "Rename",
  "dialog.renameDescription": "Enter a new name:",
  "dialog.newFolderTitle": "New folder",
  "dialog.newFolderDescription": "Create a folder in this directory:",
  "dialog.newFileTitle": "New file",
  "dialog.newFileDescription": "Create a file in this directory:",
  "dialog.deleteFileTitle": "Delete file",
  "dialog.deleteFileDescription": 'This permanently deletes "{name}". This cannot be undone.',
  "dialog.deleteDirectoryTitle": "Delete folder",
  "dialog.deleteDirectoryDescription": 'This permanently deletes "{name}". If it is a link, only the link is removed; otherwise the folder and everything inside it are deleted. This cannot be undone.',
  "dialog.confirmRename": "Rename",
  "dialog.confirmCreate": "Create",
  "dialog.confirmDelete": "Delete",
  "error.nameEmpty": "A name is required.",
  "error.nameDots": "The name cannot be . or ..",
  "error.nameSeparators": "The name cannot contain /, \\, or NUL.",
  "error.nameTooLong": "The name is too long (255 UTF-8 bytes maximum).",
  "error.badRequest": "Invalid request: {message}",
  "error.notFound": "The file or folder no longer exists.",
  "error.forbidden": "Paths outside the workspace and the workspace root cannot be modified.",
  "error.permission": "Permission denied.",
  "error.conflict": "A file or folder with that name already exists.",
  "error.unsupportedHost": "This session uses a remote execution host; this operation is not supported.",
  "error.fs": "Operation failed: {message}",
  "error.network": "Could not reach DSH.",
  "error.timeout": "The request timed out; the change may still be in progress. Check the file tree.",
  "error.generic": "Operation failed: {message}",
  "success.renamed": 'Renamed to "{name}".',
  "success.deleted": 'Deleted "{name}".',
  "success.folderCreated": 'Created folder "{name}".',
  "success.fileCreated": 'Created file "{name}".'
};

// src/client/styles.js
var STYLES = `
.dfm-root {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(24px, var(--dsh-frame-overlay-top, 24px)) 24px;
  pointer-events: auto;
}

.dfm-mask {
  position: absolute;
  inset: var(--dsh-frame-chrome-top, 0px) 0 0;
  backdrop-filter: var(--dsw-mask-blur);
}

.dfm-mask::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--dsw-alias-bg-mask-1);
  animation: dfm-fade-in var(--ds-transition-duration) var(--ds-ease-in-out);
}

.dfm-dialog {
  box-sizing: border-box;
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: min(380px, 100%);
  max-height: 100%;
  margin: 0;
  padding: 0 0 24px;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 22px;
  background: var(--dsw-alias-bg-layer-2);
  border: 0;
  border-radius: var(--dsw-radius-panel);
  box-shadow: var(--dsw-elevation-prominent);
  animation: dfm-fade-in var(--ds-transition-duration) var(--ds-ease-in-out);
}

.dfm-dialog:focus {
  outline: none;
}

.dfm-content {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  overflow-y: auto;
}

.dfm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 22px 24px 12px;
}

.dfm-title {
  margin: 0;
  font-size: 16px;
  line-height: 24px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dfm-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  border: none;
  border-radius: var(--dsw-radius-sm);
  cursor: pointer;
}

@media (hover: hover) {
  .dfm-close:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}

.dfm-close:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.dfm-close:focus-visible,
.dfm-button:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}

.dfm-description {
  margin: 0;
  padding: 0 24px;
  font-size: 14px;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}

.dfm-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  margin-top: 16px;
  padding: 0 24px;
}

.dfm-path {
  margin: 0;
  padding: 0 24px;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.dfm-description + .dfm-path {
  margin-top: 6px;
}

.dfm-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  margin: 0;
}

.dfm-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}

.dfm-input-wrap {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  height: 32px;
  padding: 0 8px;
  background: var(--dsw-alias-bg-layer-1);
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-md);
}

.dfm-input-wrap:focus-within {
  border-color: var(--dsw-alias-state-business-primary);
}

.dfm-input {
  flex: 1;
  min-width: 0;
  padding: 0;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 14px;
  line-height: 22px;
  background: transparent;
  border: none;
  outline: none;
}

.dfm-input::placeholder {
  color: var(--dsw-alias-label-tertiary);
}

.dfm-input:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.dfm-input:read-only {
  cursor: progress;
  opacity: 0.7;
}

.dfm-error {
  margin: 0;
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 18px;
}

.dfm-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 24px;
}

.dfm-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 14px;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 14px;
  line-height: 22px;
  background: transparent;
  border: none;
  border-radius: var(--dsw-radius-md);
  cursor: pointer;
}

.dfm-button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.dfm-button-primary {
  color: var(--dsw-alias-label-primary-foreground);
  background: var(--dsw-alias-button-primary-fill);
}

.dfm-button-outline {
  border: 0.5px solid transparent;
  background: transparent;
  box-shadow: inset 0 0 0 var(--dsh-hairline-width, 0.5px)
    var(--dsh-button-outline-color, var(--dsw-alias-border-l3));
}

@media (hover: hover) {
  .dfm-button-primary:hover:not(:disabled) {
    background: var(--dsw-alias-button-primary-hover);
  }

  .dfm-button-outline:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}

.dfm-button-danger {
  --dsw-alias-button-primary-fill: var(--dsw-alias-state-error-primary);
  --dsw-alias-button-primary-hover: var(--dsw-alias-state-error-primary);
}

@media (pointer: coarse) {
  .dfm-input {
    font-size: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dfm-mask::after,
  .dfm-dialog {
    animation: none;
  }
}

@keyframes dfm-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
`;

// src/client/index.jsx
var inject = ["contextMenus", "locale", "sessions", "slots"];
function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), "file-manager: locale");
  const t = ctx.locale.bind(NS);
  ctx.effect(() => {
    if (typeof document === "undefined") return () => {
    };
    const style = document.createElement("style");
    style.dataset.dshFileManager = "styles";
    style.textContent = STYLES;
    document.head.append(style);
    return () => {
      style.remove();
    };
  }, "file-manager: styles");
  const openOperation = (type, target, kind) => {
    if (type === "newFolder" || type === "newFile") {
      dialogStore.open({
        type,
        sessionId: target.sessionId,
        path: target.path,
        name: t(type === "newFolder" ? "defaultFolderName" : "defaultFileName"),
        kind: type === "newFile" ? "file" : kind
      });
      return;
    }
    dialogStore.open({
      type,
      sessionId: target.sessionId,
      path: target.path,
      name: baseName(target.path),
      kind
    });
  };
  const action = (type, target, kind, separatorBefore) => ({
    id: type,
    label: t(`menu.${type}`),
    icon: { key: `file-manager.${type}` },
    ...separatorBefore ? { separatorBefore: true } : {},
    ...type === "delete" ? { danger: true } : {},
    run: () => {
      openOperation(type, target, kind);
    }
  });
  ctx.effect(() => ctx.contextMenus.register({
    id: "file-manager.file",
    target: "file",
    order: 400,
    observe: () => [ctx.locale],
    resolve: (target) => {
      const cwd = sessionDirectory(ctx.sessions, target.sessionId);
      return fileMenuKinds(target, cwd).map((type, index) => action(type, target, "file", index === 0));
    }
  }), "file-manager: file menu actions");
  ctx.effect(() => ctx.contextMenus.register({
    id: "file-manager.directory",
    target: "directory",
    order: 400,
    observe: () => [ctx.locale],
    resolve: (target) => {
      const cwd = sessionDirectory(ctx.sessions, target.sessionId);
      return directoryMenuKinds(target, cwd).map((type, index) => action(type, target, "directory", index === 0));
    }
  }), "file-manager: directory menu actions");
  ctx.slots.inject("contextMenu.icon", function* () {
    yield ctx.slots.register({ name: "contextMenu.icon", key: "file-manager.rename" }, RenameIcon);
    yield ctx.slots.register({ name: "contextMenu.icon", key: "file-manager.delete" }, DeleteIcon);
    yield ctx.slots.register({ name: "contextMenu.icon", key: "file-manager.newFolder" }, NewFolderIcon);
    yield ctx.slots.register({ name: "contextMenu.icon", key: "file-manager.newFile" }, NewFileIcon);
  });
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({
    name: "shell.overlay",
    id: "file-manager.dialog",
    locale: NS,
    inject: () => ({ notify: (text, success) => {
      ctx.contextMenus.notify(text, success);
    } })
  }, FileManagerDialog));
}

		return module.exports;
	},
});
