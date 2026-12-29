// patch-main.js — main-process shim.
// Loaded instead of ./electron.js via package.json "main".
// It does two things and then hands over to the untouched original entry point:
//   1) point userData somewhere else (so a patched copy cannot fight the
//      installed build over the single-instance lock / database)
//   2) give <video> requests the Referer header that hotlink-protected CDNs
//      require (reactor.cc and friends 404 without it)
const path = require("path")
const fs = require("fs")
const http = require("http")
const crypto = require("crypto")
const { app, session, dialog, BrowserWindow } = require("electron")

// Evidence channel: everything this shim observes lands in a file we can read,
// because a packaged Electron app prints nothing when it dies early.
// Defaults to the app's own userData dir; override with FR_LOG.
const LOG_PATH =
    process.env.FR_LOG || path.join(app.getPath("userData"), "media-patch.log")
function trace(...args) {
    if (!LOG_PATH) return
    const line = `${new Date().toISOString()} ${args.join(" ")}\n`
    try {
        try {
            const st = fs.statSync(LOG_PATH)
            if (st.size > 256 * 1024) fs.writeFileSync(LOG_PATH, "")
        } catch (e) {
            /* first run */
        }
        fs.appendFileSync(LOG_PATH, line)
    } catch (e) {
        /* nothing else we can do */
    }
}
trace(
    "=== patch-main start, pid",
    process.pid,
    "argv:",
    process.argv.slice(1).join(" ")
)
process.on("uncaughtException", err => {
    trace("UNCAUGHT", err && err.stack ? err.stack : String(err))
})

// 1) isolated profile (only when the launcher asks for it)
if (process.env.FR_USERDATA) {
    try {
        app.setPath("userData", process.env.FR_USERDATA)
        trace("userData ->", app.getPath("userData"))
    } catch (e) {
        trace("setPath failed", e && e.message)
        console.error("[fr-media-patch] setPath failed", e)
    }
}

// ------------------------------------------------ pending restore on boot
//
// A restore staged from the running app cannot overwrite the live SQLite file
// while it is open, so the import flow copies everything into a `.restore-pending`
// folder and relaunches. This hook applies the staged files before the original
// entry point (and its DB connection) starts.

const RESTORE_PENDING_DIR = ".restore-pending"
const RESTORE_META = "restore-pending.json"

function applyPendingRestore() {
    const userData = app.getPath("userData")
    const pendingDir = path.join(userData, RESTORE_PENDING_DIR)
    const metaPath = path.join(pendingDir, RESTORE_META)
    if (!fs.existsSync(metaPath)) return
    let meta
    try {
        meta = JSON.parse(fs.readFileSync(metaPath, "utf8"))
    } catch (e) {
        trace("pending restore meta unreadable", e && e.message)
        return
    }
    try {
        for (const entry of meta.entries || []) {
            const src = path.join(pendingDir, entry.name)
            const dst = path.join(userData, entry.name)
            if (!fs.existsSync(src)) continue
            if (entry.type === "dir") {
                fs.rmSync(dst, { recursive: true, force: true })
                fs.cpSync(src, dst, { recursive: true })
            } else {
                fs.copyFileSync(src, dst)
            }
        }
        trace("pending restore applied:", (meta.entries || []).length, "entries")
    } catch (e) {
        trace("pending restore apply failed", e && e.message)
    } finally {
        fs.rmSync(pendingDir, { recursive: true, force: true })
    }
}
applyPendingRestore()

const MULTI_LABEL = new Set([
    "co.uk",
    "org.uk",
    "ac.uk",
    "com.cn",
    "net.cn",
    "org.cn",
    "com.au",
    "net.au",
    "co.jp",
    "ne.jp",
    "com.br",
    "com.tw",
    "com.hk",
    "co.kr",
    "co.in",
    "com.ru",
])

function registrableDomain(host) {
    const parts = String(host || "").split(".")
    if (parts.length <= 2) return parts.join(".")
    const last2 = parts.slice(-2).join(".")
    if (MULTI_LABEL.has(last2)) return parts.slice(-3).join(".")
    return last2
}

const VIDEO_URL = /\.(webm|mp4|m4v|ogv|mov)(\?|#|$)/i

// Requests that need a Referer to get past a hotlink check.
//
// `image` is here because the page is loaded from file://, and Chromium sends
// no Referer for a file:// origin — so every thumbnail from reactor.cc's CDN
// came back 403 (the videos were covered by `media`, the pictures were not).
// A page served over http(s) would have sent the same-origin Referer we now
// add, so this restores normal browser behaviour rather than inventing it.
function injectReferer(details, callback) {
    const { requestHeaders, url, resourceType } = details
    const needsReferer =
        resourceType === "media" ||
        resourceType === "image" ||
        VIDEO_URL.test(url || "")
    if (needsReferer) {
        const has =
            requestHeaders.Referer ||
            requestHeaders.referer ||
            requestHeaders.REFERER
        if (!has) {
            try {
                const host = new URL(url).hostname
                requestHeaders.Referer = `https://${registrableDomain(host)}/`
            } catch (e) {
                // non-http schemes: leave untouched
            }
        }
    }
    callback({ requestHeaders })
}

function installWebRequest(ses) {
    if (!ses || ses.__frRefererPatch) return
    try {
        ses.__frRefererPatch = true
        ses.webRequest.onBeforeSendHeaders(
            { urls: ["<all_urls>"] },
            injectReferer
        )
        console.log("[fr-media-patch] referer injector installed")
    } catch (e) {
        console.error("[fr-media-patch] install failed", e)
    }
}

app.on("session-created", installWebRequest)

// ------------------------------------------------------- Eagle import bridge
//
// The renderer cannot call Eagle's API directly: Eagle serves it without CORS
// headers, so a fetch() from the page would be blocked. We therefore run a
// tiny loopback HTTP endpoint in the main process and let the renderer talk to
// that instead. The endpoint only listens on 127.0.0.1 and requires a random
// per-run token, so no other program on the machine can drive it.

const EAGLE_API = "http://127.0.0.1:41595"
let eagleBridge = null

function refererFor(url) {
    try {
        const host = new URL(url).hostname
        return `https://${registrableDomain(host)}/`
    } catch (e) {
        return ""
    }
}

function eagleImport(payload, folderId) {
    return new Promise(resolve => {
        const body = JSON.stringify({
            url: payload.url,
            name: payload.name || "untitled",
            website: payload.website || "",
            tags: ["Fluent Reader"],
            headers: { referer: refererFor(payload.url) },
            // No folderId means Eagle's own "unfiled" bucket, which is what an
            // unmapped source should fall back to.
            ...(folderId ? { folderId } : {}),
        })
        const req = http.request(
            `${EAGLE_API}/api/item/addFromURL`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Content-Length": Buffer.byteLength(body),
                },
            },
            res => {
                let out = ""
                res.on("data", c => (out += c))
                res.on("end", () => {
                    trace("eagle api ->", res.statusCode, out.slice(0, 200))
                    let parsed = null
                    try {
                        parsed = JSON.parse(out)
                    } catch (e) {
                        /* keep null */
                    }
                    resolve({
                        ok: Boolean(parsed && parsed.status === "success"),
                        status: res.statusCode,
                        detail: parsed ? parsed.status : out.slice(0, 200),
                    })
                })
            }
        )
        req.on("error", err => {
            trace("eagle api error:", err.message)
            resolve({ ok: false, error: err.message })
        })
        req.write(body)
        req.end()
    })
}

function eagleItemCount() {
    return new Promise(resolve => {
        const req = http.request(
            `${EAGLE_API}/api/item/list?limit=400&orderBy=-CREATEDATE`,
            { method: "GET" },
            res => {
                let out = ""
                res.on("data", c => (out += c))
                res.on("end", () => {
                    try {
                        const parsed = JSON.parse(out)
                        resolve(
                            Array.isArray(parsed.data) ? parsed.data.length : -1
                        )
                    } catch (e) {
                        resolve(-1)
                    }
                })
            }
        )
        req.on("error", () => resolve(-1))
        req.end()
    })
}

// --------------------------------------------- Eagle folders + per-source map
//
// Every import used to land in Eagle's "unfiled" bucket. A source can now be
// pointed at its own folder: the mapping lives in a small JSON file next to the
// app's config, so the app's own storage never sees it and a config reset is not
// needed to fix it. Eagle is asked for the folder tree on demand, and the tree
// is cached briefly so a burst of imports does not hammer it.

const EAGLE_FOLDER_MAP_FILE = "eagle-folders.json"
const EAGLE_FOLDER_CACHE_MS = 60000
let eagleFolderCache = { at: 0, list: null }

function folderMapPath() {
    return path.join(app.getPath("userData"), EAGLE_FOLDER_MAP_FILE)
}

// { "<sid>": { id, name } }
function readFolderMap() {
    try {
        const parsed = JSON.parse(fs.readFileSync(folderMapPath(), "utf8"))
        const sources = parsed && parsed.sources
        if (sources && typeof sources === "object") {
            const clean = {}
            for (const [sid, entry] of Object.entries(sources)) {
                if (!entry || typeof entry.id !== "string" || !entry.id) continue
                clean[sid] = {
                    id: entry.id,
                    name: typeof entry.name === "string" ? entry.name : "",
                    path: typeof entry.path === "string" ? entry.path : "",
                }
            }
            return clean
        }
    } catch (e) {
        /* first run, or a hand-edited file */
    }
    return {}
}

function writeFolderMap(sources) {
    const file = folderMapPath()
    const tmp = file + ".tmp"
    try {
        fs.writeFileSync(tmp, JSON.stringify({ version: 1, sources }, null, 2))
        fs.renameSync(tmp, file)
        return true
    } catch (e) {
        trace("eagle folder map write failed:", e && e.message)
        try {
            fs.rmSync(tmp, { force: true })
        } catch (e2) {
            /* nothing left to clean */
        }
        return false
    }
}

// Eagle answers /api/folder/list with the whole tree, children nested. Only the
// three fields the picker needs are kept: id, name and the subtree.
function slimFolders(nodes) {
    if (!Array.isArray(nodes)) return []
    return nodes.map(node => ({
        id: node.id,
        name: node.name,
        pinyin: node.pinyin || "",
        children: slimFolders(node.children),
    }))
}

function eagleFolderList() {
    return new Promise(resolve => {
        const req = http.request(
            `${EAGLE_API}/api/folder/list`,
            { method: "GET" },
            res => {
                let out = ""
                res.on("data", c => (out += c))
                res.on("end", () => {
                    try {
                        const parsed = JSON.parse(out)
                        if (parsed && parsed.status === "success") {
                            resolve({ ok: true, folders: slimFolders(parsed.data) })
                        } else {
                            resolve({ ok: false, error: "Eagle 返回异常" })
                        }
                    } catch (e) {
                        resolve({ ok: false, error: "Eagle 返回的不是 JSON" })
                    }
                })
            }
        )
        req.on("error", err => {
            trace("eagle folder list error:", err.message)
            resolve({ ok: false, error: err.message })
        })
        req.end()
    })
}

async function eagleFoldersCached() {
    const now = Date.now()
    if (eagleFolderCache.list && now - eagleFolderCache.at < EAGLE_FOLDER_CACHE_MS) {
        return eagleFolderCache.list
    }
    const result = await eagleFolderList()
    if (result.ok) {
        eagleFolderCache = { at: now, list: result.folders }
        return result.folders
    }
    return eagleFolderCache.list
}

function flattenFolders(nodes, out) {
    for (const node of nodes || []) {
        out.push(node)
        flattenFolders(node.children, out)
    }
    return out
}

// A source is pointed at a folder *by name*. Walking a 7k-folder library to find
// one is busywork, so the name is resolved against the whole tree instead, and
// what gets stored is the folder id: moving or renaming the folder inside Eagle
// keeps the id, so later imports still land in it.
function folderRowsTree(list) {
    const rows = []
    const walk = (nodes, parent, depth) => {
        for (const node of nodes || []) {
            const here = parent ? parent + " / " + node.name : node.name
            rows.push({
                id: node.id,
                name: node.name || "",
                path: here,
                depth,
                pinyin: node.pinyin || "",
            })
            walk(node.children, here, depth + 1)
        }
    }
    walk(list, "", 0)
    return rows
}

// Eagle folder names may themselves contain "/" — the library here does — so a
// pasted path is only unwrapped when it uses Eagle's own " / " separator.
function eagleLeafName(raw) {
    const text = String(raw || "")
        .replace(/\s+/g, " ")
        .trim()
    if (!text) return ""
    const parts = text.split(" / ")
    return (parts.length > 1 ? parts[parts.length - 1] : text).trim()
}

function matchByFolderName(rows, rawName) {
    const leaf = eagleLeafName(rawName)
    if (!leaf) return { leaf: "", exact: null, matches: [], similar: [] }
    const needle = leaf.toLowerCase()
    const matches = rows
        .filter(row => row.name.trim().toLowerCase() === needle)
        .sort((a, b) => a.depth - b.depth || a.path.length - b.path.length)
    const similar = matches.length
        ? []
        : rows
              .filter(row => {
                  const name = row.name.trim().toLowerCase()
                  const pinyin = (row.pinyin || "").toLowerCase()
                  return name.includes(needle) || (pinyin && pinyin.includes(needle))
              })
              .sort((a, b) => a.depth - b.depth || a.name.length - b.name.length)
              .slice(0, 8)
    return {
        leaf,
        exact: matches.length === 1 ? matches[0] : null,
        matches: matches.slice(0, 8),
        similar,
    }
}

// An unknown name means a new folder, and a new one is only ever created at the
// top level: a wrong guess about where it belongs would be harder to notice than
// a folder sitting on its own.
function eagleCreateFolder(name) {
    return new Promise(resolve => {
        const body = JSON.stringify({ folderName: name })
        const req = http.request(
            `${EAGLE_API}/api/folder/create`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Content-Length": Buffer.byteLength(body),
                },
            },
            res => {
                let out = ""
                res.on("data", c => (out += c))
                res.on("end", () => {
                    trace("eagle folder create ->", res.statusCode, out.slice(0, 200))
                    let parsed = null
                    try {
                        parsed = JSON.parse(out)
                    } catch (e) {
                        /* keep null */
                    }
                    const data = parsed && parsed.data
                    if (parsed && parsed.status === "success" && data && data.id) {
                        eagleFolderCache = { at: 0, list: null }
                        resolve({
                            ok: true,
                            folder: {
                                id: data.id,
                                name: data.name || name,
                                path: data.name || name,
                            },
                        })
                    } else {
                        resolve({ ok: false, error: "Eagle 没能新建文件夹" })
                    }
                })
            }
        )
        req.on("error", err => {
            trace("eagle folder create error:", err.message)
            resolve({ ok: false, error: err.message })
        })
        req.end(body)
    })
}

// Store the folder for one source. No name and no id means "back to unfiled".
async function setSourceFolder(sid, payload) {
    const wanted = String(payload.name || "").trim()
    const chosenId = typeof payload.folderId === "string" ? payload.folderId : ""
    const sources = readFolderMap()
    if (!wanted && !chosenId) {
        delete sources[sid]
        if (!writeFolderMap(sources)) return { ok: false, error: "写入映射失败" }
        trace("eagle folder map:", sid, "(cleared)")
        return { ok: true, cleared: true, map: sources }
    }
    const list = await eagleFoldersCached()
    if (!list) return { ok: false, error: "读不到 Eagle 的文件夹，确认 Eagle 正在运行" }
    const rows = folderRowsTree(list)
    const match = matchByFolderName(rows, wanted)
    let hit = chosenId ? rows.find(row => row.id === chosenId) || null : match.exact
    let created = false
    if (!hit && !chosenId && match.matches.length > 1) {
        return {
            ok: false,
            error: "有 " + match.matches.length + " 个同名文件夹，选一个",
            matches: match.matches,
        }
    }
    if (!hit) {
        const name = match.leaf || wanted
        if (!name) return { ok: false, error: "先填文件夹名" }
        if (/[\\/:*?"<>|]/.test(name)) return { ok: false, error: "这个名字里有 Eagle 不允许的字符" }
        const made = await eagleCreateFolder(name)
        if (!made.ok) return made
        hit = { id: made.folder.id, name: made.folder.name, path: made.folder.path }
        created = true
    }
    sources[String(sid)] = {
        id: hit.id,
        name: hit.name || "",
        path: hit.path || hit.name || "",
    }
    if (!writeFolderMap(sources)) return { ok: false, error: "写入映射失败" }
    trace("eagle folder map:", sid, hit.name, created ? "(created)" : "")
    return {
        ok: true,
        created,
        folder: { id: hit.id, name: hit.name || "", path: hit.path || hit.name || "" },
        map: sources,
    }
}

function queryParam(url, key) {
    try {
        return new URL(url, "http://127.0.0.1").searchParams.get(key) || ""
    } catch (e) {
        return ""
    }
}

// Where should this import go? An unmapped source keeps Eagle's default
// behaviour. A mapped source whose folder has since been deleted or renamed in
// Eagle must not fail the import, so it also falls back — but says so.
async function resolveImportFolder(sid) {
    if (sid === undefined || sid === null || sid === "") {
        return { folderId: null, folder: "", missing: false }
    }
    const entry = readFolderMap()[String(sid)]
    if (!entry || !entry.id) return { folderId: null, folder: "", missing: false }
    const list = await eagleFoldersCached()
    if (!list) return { folderId: entry.id, folder: entry.name, missing: false }
    const hit = flattenFolders(list, []).find(node => node.id === entry.id)
    if (!hit) {
        trace("eagle folder gone for source", sid, entry.id, entry.name)
        return { folderId: null, folder: entry.name, missing: true }
    }
    return { folderId: hit.id, folder: hit.name, missing: false }
}

// ----------------------------------------------------- manual data backup
//
// The built-in JSON export only carries sources/items/store settings. This
// file-level bundle also keeps the raw SQLite database, the per-source Eagle
// folder map and the cached source icons, and restores by relaunching before
// the DB opens.

const BACKUP_FILES = ["fluent-reader.db", "config.json", "eagle-folders.json"]
const BACKUP_DB_SIDECARS = [
    "fluent-reader.db-wal",
    "fluent-reader.db-shm",
    "fluent-reader.db-journal",
]
const BACKUP_DIRS = ["icons"]

function backupEntries() {
    const userData = app.getPath("userData")
    const entries = []
    for (const name of BACKUP_FILES) {
        if (fs.existsSync(path.join(userData, name)))
            entries.push({ name, type: "file" })
    }
    for (const name of BACKUP_DB_SIDECARS) {
        if (fs.existsSync(path.join(userData, name)))
            entries.push({ name, type: "file" })
    }
    for (const name of BACKUP_DIRS) {
        if (fs.existsSync(path.join(userData, name)))
            entries.push({ name, type: "dir" })
    }
    return entries
}

function copyPath(src, dst) {
    const st = fs.statSync(src)
    if (st.isDirectory()) {
        fs.mkdirSync(dst, { recursive: true })
        for (const child of fs.readdirSync(src))
            copyPath(path.join(src, child), path.join(dst, child))
    } else {
        fs.copyFileSync(src, dst)
    }
}

function stampNow() {
    const d = new Date()
    const pad = n => String(n).padStart(2, "0")
    return (
        `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-` +
        `${pad(d.getHours())}${pad(d.getMinutes())}`
    )
}

function writeBackupBundle(target, metaExtra) {
    const userData = app.getPath("userData")
    const entries = backupEntries()
    if (!entries.some(e => e.name === "fluent-reader.db"))
        return { ok: false, error: "找不到数据库文件，无法备份" }
    fs.mkdirSync(target, { recursive: true })
    let bytes = 0
    for (const entry of entries) {
        const src = path.join(userData, entry.name)
        const dst = path.join(target, entry.name)
        if (entry.type === "dir") {
            copyPath(src, dst)
        } else {
            fs.copyFileSync(src, dst)
            bytes += fs.statSync(src).size
        }
    }
    fs.writeFileSync(
        path.join(target, "manifest.json"),
        JSON.stringify(
            {
                version: 1,
                appVersion: app.getVersion(),
                exportedAt: new Date().toISOString(),
                entries,
                ...(metaExtra || {}),
            },
            null,
            2
        )
    )
    trace("backup written", target, entries.length, "entries", bytes, "bytes")
    return { ok: true, dir: target, entries: entries.length, bytes }
}

async function doBackup() {
    const win = BrowserWindow.getFocusedWindow() || undefined
    const res = await dialog.showSaveDialog(win, {
        title: "备份 Fluent Reader 用户数据",
        defaultPath: `fluent-reader-backup-${stampNow()}`,
        properties: ["createDirectory"],
    })
    if (res.canceled || !res.filePath) return { ok: false, canceled: true }
    return writeBackupBundle(res.filePath, { kind: "manual" })
}

async function doRestore() {
    const userData = app.getPath("userData")
    const win = BrowserWindow.getFocusedWindow() || undefined
    const res = await dialog.showOpenDialog(win, {
        title: "选择要恢复的备份文件夹",
        properties: ["openDirectory"],
    })
    if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true }

    const source = res.filePaths[0]
    const manifestPath = path.join(source, "manifest.json")
    if (!fs.existsSync(manifestPath))
        return { ok: false, error: "所选文件夹不是有效的 Fluent Reader 备份（缺少 manifest.json）" }
    let manifest
    try {
        manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"))
    } catch (e) {
        return { ok: false, error: "备份清单无法读取" }
    }
    const entries = Array.isArray(manifest.entries) ? manifest.entries : []
    if (!entries.some(e => e.name === "fluent-reader.db"))
        return { ok: false, error: "备份里没有数据库文件" }
    for (const entry of entries) {
        if (!fs.existsSync(path.join(source, entry.name)))
            return { ok: false, error: `备份缺少 ${entry.name}` }
    }

    // Safety copy of the current state, so a bad restore is still reversible.
    const safety = path.join(userData, `.restore-backup-${stampNow()}`)
    fs.mkdirSync(safety, { recursive: true })
    for (const entry of backupEntries())
        copyPath(path.join(userData, entry.name), path.join(safety, entry.name))

    // Stage everything; the boot hook applies it before the DB opens.
    const pendingDir = path.join(userData, RESTORE_PENDING_DIR)
    fs.rmSync(pendingDir, { recursive: true, force: true })
    fs.mkdirSync(pendingDir, { recursive: true })
    for (const entry of entries) {
        const dst = path.join(pendingDir, entry.name)
        if (entry.type === "dir") copyPath(path.join(source, entry.name), dst)
        else fs.copyFileSync(path.join(source, entry.name), dst)
    }
    fs.writeFileSync(
        path.join(pendingDir, RESTORE_META),
        JSON.stringify(
            { sourceDir: source, at: new Date().toISOString(), entries },
            null,
            2
        )
    )
    trace("restore staged, safety copy at", safety)
    return { ok: true, restart: true, safety }
}

// ----------------------------------------------------- automatic backup
//
// A lightweight scheduled counterpart to the manual bundle above. The config
// lives in its own JSON next to the app data; backups land in a chosen folder,
// keep the N newest bundles, and only run when the interval has elapsed.

const AUTO_BACKUP_FILE = "auto-backup.json"
const AUTO_INTERVALS = [1, 6, 12, 24, 72]
const AUTO_BACKUP_PREFIX = "fluent-reader-backup-"

const AUTO_DEFAULTS = {
    enabled: false,
    dir: "",
    intervalHours: 24,
    keep: 5,
    lastBackupAt: "",
    lastResult: "",
}

function autoConfigPath() {
    return path.join(app.getPath("userData"), AUTO_BACKUP_FILE)
}

function readAutoConfig() {
    let stored = {}
    try {
        stored = JSON.parse(fs.readFileSync(autoConfigPath(), "utf8")) || {}
    } catch (e) {
        /* first run */
    }
    const interval = AUTO_INTERVALS.includes(Number(stored.intervalHours))
        ? Number(stored.intervalHours)
        : AUTO_DEFAULTS.intervalHours
    const keep = Number.isInteger(Number(stored.keep))
        ? Math.min(30, Math.max(1, Number(stored.keep)))
        : AUTO_DEFAULTS.keep
    return {
        enabled: stored.enabled === true,
        dir: typeof stored.dir === "string" ? stored.dir : "",
        intervalHours: interval,
        keep,
        lastBackupAt:
            typeof stored.lastBackupAt === "string" ? stored.lastBackupAt : "",
        lastResult: typeof stored.lastResult === "string" ? stored.lastResult : "",
    }
}

function writeAutoConfig(patch) {
    const next = { ...readAutoConfig(), ...(patch || {}) }
    const file = autoConfigPath()
    const tmp = file + ".tmp"
    try {
        fs.writeFileSync(tmp, JSON.stringify(next, null, 2))
        fs.renameSync(tmp, file)
        return next
    } catch (e) {
        trace("auto-backup config write failed:", e && e.message)
        try {
            fs.rmSync(tmp, { force: true })
        } catch (e2) {
            /* clean up */
        }
        return next
    }
}

// Keep only the N newest bundles in the backup folder; leave anything else alone.
function rotateAutoBackups(dir, keep) {
    let names = []
    try {
        names = fs
            .readdirSync(dir, { withFileTypes: true })
            .filter(d => d.isDirectory() && d.name.startsWith(AUTO_BACKUP_PREFIX))
            .filter(d => fs.existsSync(path.join(dir, d.name, "manifest.json")))
            .map(d => d.name)
    } catch (e) {
        return 0
    }
    names.sort() // stamp prefix makes lexical order == chronological order
    const stale = names.slice(0, Math.max(0, names.length - keep))
    let removed = 0
    for (const name of stale) {
        try {
            fs.rmSync(path.join(dir, name), { recursive: true, force: true })
            removed++
        } catch (e) {
            trace("auto-backup rotate failed:", name, e && e.message)
        }
    }
    return removed
}

async function runAutoBackup(reason) {
    const cfg = readAutoConfig()
    const force = reason === "manual"
    if (!force && !cfg.enabled) return { ok: false, skipped: true, reason: "disabled" }
    if (!cfg.dir) return { ok: false, skipped: true, reason: "no-dir" }
    if (!force && cfg.lastBackupAt) {
        const due = Date.now() - new Date(cfg.lastBackupAt).getTime()
        if (Number.isFinite(due) && due < cfg.intervalHours * 3600_000)
            return { ok: false, skipped: true, reason: "not-due" }
    }
    try {
        const target = path.join(
            cfg.dir,
            `${AUTO_BACKUP_PREFIX}${stampNow()}`
        )
        const result = writeBackupBundle(target, { kind: "auto", reason })
        if (!result.ok) return result
        const removed = rotateAutoBackups(cfg.dir, cfg.keep)
        writeAutoConfig({
            lastBackupAt: new Date().toISOString(),
            lastResult: `ok: ${result.dir}${removed ? `（清理 ${removed} 份旧备份）` : ""}`,
        })
        trace("auto backup done", result.dir, "removed", removed)
        return { ...result, rotated: removed }
    } catch (e) {
        const message = String((e && e.message) || e)
        writeAutoConfig({ lastResult: "error: " + message })
        trace("auto backup failed:", message)
        return { ok: false, error: message }
    }
}

let autoBackupTimer = null

function setupAutoBackup() {
    if (autoBackupTimer) return
    // First pass shortly after startup, then a periodic check every 30 minutes;
    // runAutoBackup itself decides whether the interval has actually elapsed.
    setTimeout(() => runAutoBackup("startup"), 20_000)
    autoBackupTimer = setInterval(() => runAutoBackup("interval"), 30 * 60_000)
}

// Collect a JSON body, capped so a runaway client cannot fill memory.
function readBody(req, done) {
    let raw = ""
    let over = false
    req.on("data", chunk => {
        if (over) return
        raw += chunk
        if (raw.length > 1e6) {
            over = true
            req.destroy()
        }
    })
    req.on("end", () => {
        if (!over) done(raw)
    })
}

function startEagleBridge() {
    if (eagleBridge) return
    const token = crypto.randomBytes(16).toString("hex")
    // The page is loaded from file://, so its origin is "null" and every call to
    // this loopback endpoint is cross-origin. The request carries a custom
    // X-Fr-Token header and a JSON content type, which makes it non-simple, so
    // the browser sends an OPTIONS preflight first. Without an answer to that
    // preflight fetch() rejects with "Failed to fetch" before ever POSTing.
    const CORS = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, X-Fr-Token",
        "Access-Control-Max-Age": "600",
    }
    const server = http.createServer((req, res) => {
        if (req.method === "OPTIONS") {
            res.writeHead(204, CORS)
            res.end()
            return
        }
        const reply = payload => {
            res.writeHead(200, {
                "Content-Type": "application/json",
                ...CORS,
            })
            res.end(JSON.stringify(payload))
        }
        const route = String(req.url || "").split("?")[0]
        if (req.headers["x-fr-token"] !== token) {
            trace("eagle bridge: bad token")
            res.writeHead(403, CORS)
            res.end("{}")
            return
        }
        // ---- resolve a typed folder name against the library, for the hint list
        if (req.method === "GET" && route === "/eagle/folders/resolve") {
            const q = queryParam(req.url, "q")
            eagleFoldersCached().then(list => {
                if (!list) {
                    reply({ ok: false, error: "读不到 Eagle 的文件夹" })
                    return
                }
                const result = matchByFolderName(folderRowsTree(list), q)
                reply({
                    ok: true,
                    name: result.leaf,
                    exact: result.exact,
                    matches: result.matches,
                    similar: result.similar,
                })
            })
            return
        }
        // ---- the saved per-source mapping
        if (req.method === "GET" && route === "/eagle/folders/map") {
            reply({ ok: true, map: readFolderMap() })
            return
        }
        // ---- point one source at a folder: resolve the name, create it if new
        if (req.method === "POST" && route === "/eagle/folders/set") {
            readBody(req, raw => {
                let payload = {}
                try {
                    payload = JSON.parse(raw || "{}")
                } catch (e) {
                    /* keep empty */
                }
                const sid = payload.sid === undefined ? "" : String(payload.sid)
                if (!/^\d+$/.test(sid)) {
                    reply({ ok: false, error: "bad sid" })
                    return
                }
                setSourceFolder(sid, payload)
                    .then(result => reply(result))
                    .catch(err => reply({ ok: false, error: String(err && err.message) }))
            })
            return
        }
        // ---- the import itself
        if (req.method === "POST" && route === "/eagle/import") {
            readBody(req, raw => {
                let payload = {}
                try {
                    payload = JSON.parse(raw || "{}")
                } catch (e) {
                    /* keep empty */
                }
                if (!payload.url || !/^https?:\/\//i.test(payload.url)) {
                    reply({ ok: false, error: "bad url" })
                    return
                }
                resolveImportFolder(payload.sid)
                    .then(target =>
                        eagleImport(payload, target.folderId).then(result =>
                            reply({
                                ...result,
                                folder: target.folder,
                                folderMissing: target.missing,
                            })
                        )
                    )
                    .catch(err => reply({ ok: false, error: String(err && err.message) }))
            })
            return
        }
        // ---- manual data backup
        if (req.method === "POST" && route === "/backup/export") {
            doBackup()
                .then(result => reply(result))
                .catch(err => reply({ ok: false, error: String(err && err.message) }))
            return
        }
        // ---- manual data restore: stage pending, then relaunch
        if (req.method === "POST" && route === "/backup/import") {
            doRestore()
                .then(result => {
                    reply(result)
                    if (result.ok && result.restart) {
                        setTimeout(() => {
                            try {
                                app.relaunch()
                                app.exit(0)
                            } catch (e) {
                                trace("relaunch failed", e && e.message)
                            }
                        }, 900)
                    }
                })
                .catch(err => reply({ ok: false, error: String(err && err.message) }))
            return
        }
        // ---- automatic backup: current config
        if (req.method === "GET" && route === "/autobackup/config") {
            reply({ ok: true, config: readAutoConfig() })
            return
        }
        // ---- automatic backup: save config
        if (req.method === "POST" && route === "/autobackup/config") {
            readBody(req, raw => {
                let payload = {}
                try {
                    payload = JSON.parse(raw || "{}")
                } catch (e) {
                    /* keep empty */
                }
                const patch = {}
                if (payload.enabled !== undefined) patch.enabled = payload.enabled === true
                if (typeof payload.dir === "string") patch.dir = payload.dir
                if (payload.intervalHours !== undefined) {
                    const iv = Number(payload.intervalHours)
                    if (AUTO_INTERVALS.includes(iv)) patch.intervalHours = iv
                }
                if (payload.keep !== undefined) {
                    const keep = Number(payload.keep)
                    if (Number.isInteger(keep))
                        patch.keep = Math.min(30, Math.max(1, keep))
                }
                const next = writeAutoConfig(patch)
                reply({ ok: true, config: next })
            })
            return
        }
        // ---- automatic backup: pick a folder via dialog
        if (req.method === "POST" && route === "/autobackup/pick-dir") {
            const win = BrowserWindow.getFocusedWindow() || undefined
            dialog
                .showOpenDialog(win, {
                    title: "选择自动备份保存文件夹",
                    properties: ["openDirectory"],
                })
                .then(res => {
                    if (res.canceled || !res.filePaths.length)
                        reply({ ok: false, canceled: true })
                    else reply({ ok: true, dir: res.filePaths[0] })
                })
                .catch(err => reply({ ok: false, error: String(err && err.message) }))
            return
        }
        // ---- automatic backup: run one right now
        if (req.method === "POST" && route === "/autobackup/now") {
            runAutoBackup("manual")
                .then(result => reply(result))
                .catch(err => reply({ ok: false, error: String(err && err.message) }))
            return
        }
        res.writeHead(404, CORS)
        res.end("{}")
    })
    server.on("error", err => trace("eagle bridge error:", err.message))
    server.listen(0, "127.0.0.1", () => {
        eagleBridge = { port: server.address().port, token }
        trace("eagle bridge listening on 127.0.0.1:" + eagleBridge.port)
        for (const contents of knownContents) injectBridge(contents)
    })
}

function injectBridge(contents) {
    if (!eagleBridge) return
    if (contents.isDestroyed()) return
    const icon = readAppIcon()
    const payload = JSON.stringify({
        port: eagleBridge.port,
        token: eagleBridge.token,
        // The renderer keeps its accents (the clip progress bar) on the same
        // palette as the taskbar icon the user picked in settings. custom is
        // whatever icon the user imported; its accent is stored next to it.
        icon: icon.value,
        accent: icon.accent,
    })
    contents
        .executeJavaScript(
            `window.__frEagle = ${payload}; window.dispatchEvent(new Event("fr-bridge")); true;`
        )
        .catch(err => trace("bridge inject failed:", err.message))
}

// The icon choice lives in the app's own config.json. Re-injecting on every
// write keeps the accent live when the user flips it in settings, without the
// patch having to know anything else about how settings work.
const APP_ICON_VALUES = new Set(["default", "orange", "custom"])
const HEX_COLOUR = /^#[0-9a-f]{6}$/i

function configPath() {
    return path.join(app.getPath("userData"), "config.json")
}

// { value, accent }: custom icons carry an accent sampled from the image, the
// two built-in variants fall back to their own CSS blocks.
function readAppIcon() {
    try {
        const raw = fs.readFileSync(configPath(), "utf8")
        const config = JSON.parse(raw)
        const value = APP_ICON_VALUES.has(config.appIcon)
            ? config.appIcon
            : "default"
        const accent =
            value === "custom" && HEX_COLOUR.test(config.appIconAccent || "")
                ? config.appIconAccent
                : null
        return { value, accent }
    } catch (e) {
        return { value: "default", accent: null }
    }
}

let iconWatcher = null
let iconWatchTimer = null

function watchAppIcon() {
    if (iconWatcher) return
    try {
        iconWatcher = fs.watch(configPath(), { persistent: false }, () => {
            if (iconWatchTimer) return
            // electron-store rewrites the file in one go, but the event often
            // fires before the bytes land; wait a beat and read it once.
            iconWatchTimer = setTimeout(() => {
                iconWatchTimer = null
                for (const contents of knownContents) injectBridge(contents)
            }, 250)
        })
        iconWatcher.on("error", err => trace("icon watch error:", err.message))
        trace("watching app icon")
    } catch (e) {
        trace("icon watch failed", e && e.message)
    }
}

// Debug switch must be set before the app is ready, and the Electron build here
// rejects it on the real command line, so set it from inside.
if (process.env.FR_DEBUG_PORT) {
    try {
        app.commandLine.appendSwitch(
            "remote-debugging-port",
            process.env.FR_DEBUG_PORT
        )
        trace("remote debugging port", process.env.FR_DEBUG_PORT)
    } catch (e) {
        trace("appendSwitch failed", e && e.message)
    }
}

// Funnel renderer console output (our shim logs there) into the log file.
const knownContents = new Set()
app.on("web-contents-created", (event, contents) => {
    knownContents.add(contents)
    contents.on("console-message", (e, level, message) => {
        trace("[renderer]", message)
    })
    contents.on("did-finish-load", () => {
        trace("[renderer] did-finish-load", contents.getURL())
        injectBridge(contents)
    })
})

// The original entry point. It creates the window; our listener above is
// already in place, and the default session is covered again below.
trace("requiring electron.js")
require(path.join(__dirname, "electron.js"))
trace("electron.js loaded")

app.whenReady().then(() => {
    trace("app ready")
    installWebRequest(session.defaultSession)
    startEagleBridge()
    watchAppIcon()
    setupAutoBackup()
})

// Self-check: no devtools needed. Waits for the card list, then reports what
// the shim found and whether hovering a video card actually starts playback.
if (process.env.FR_SELFCHECK) {
    const delay = Number(process.env.FR_SELFCHECK) || 8000
    setTimeout(async () => {
        try {
            const all = require("electron").BrowserWindow.getAllWindows()
            trace("windows:", all.length)
            if (!all.length) return
            const wc = all[0].webContents
            const summary = await wc.executeJavaScript(`(() => {
                const cards = [...document.querySelectorAll('.card[data-iid]')]
                const media = cards.filter(c => c.dataset.frMedia)
                return JSON.stringify({
                    ready: !!window.__frMediaPatch,
                    dbBridge: !!(window.db && window.db.execute),
                    eagleBridge: !!window.__frEagle,
                    cards: cards.length,
                    mediaCards: media.length,
                    kinds: media.map(c => c.dataset.frMedia),
                    videos: document.querySelectorAll('video.fr-zoom').length,
                    badges: document.querySelectorAll('.fr-media-badge').length,
                    eagleButtons: document.querySelectorAll('button.fr-eagle-btn').length,
                    log: (window.__frMediaPatchLog || []).slice(-12)
                })
            })()`)
            trace("SELFCHECK dom:", summary)

            // Eagle import: drive the button with a real mouse event, then
            // confirm Eagle's library actually grew.
            const eagleBefore = await eagleItemCount()
            const geom = await wc.executeJavaScript(`(() => {
                const btn = document.querySelector('button.fr-eagle-btn')
                if (!btn) return 'no button'
                const r = btn.getBoundingClientRect()
                if (r.width === 0 || r.height === 0) return 'button has no box'
                return JSON.stringify({
                    x: Math.round(r.x + r.width / 2),
                    y: Math.round(r.y + r.height / 2),
                    visible: r.y > 0 && r.y < 1200
                })
            })()`)
            trace("SELFCHECK eagle button:", geom)
            if (typeof geom === "string" && geom.startsWith("{")) {
                const pos = JSON.parse(geom)
                wc.sendInputEvent({
                    type: "mouseMove",
                    x: pos.x,
                    y: pos.y,
                })
                wc.sendInputEvent({
                    type: "mouseDown",
                    x: pos.x,
                    y: pos.y,
                    button: "left",
                    clickCount: 1,
                })
                wc.sendInputEvent({
                    type: "mouseUp",
                    x: pos.x,
                    y: pos.y,
                    button: "left",
                    clickCount: 1,
                })
                await new Promise(r => setTimeout(r, 6000))
                const eagleAfter = await eagleItemCount()
                trace("SELFCHECK eagle items:", eagleBefore, "->", eagleAfter)
                const label = await wc.executeJavaScript(`(() => {
                    const btn = document.querySelector('button.fr-eagle-btn')
                    return btn ? btn.textContent + ' | ' + btn.title : 'no button'
                })()`)
                trace("SELFCHECK eagle button state:", label)
            }

            const hover = await wc.executeJavaScript(`(async () => {
                const card = [...document.querySelectorAll('.card[data-iid]')]
                    .find(c => c.dataset.frMedia === 'video')
                if (!card) return 'no video card'
                card.dispatchEvent(new MouseEvent('mouseover', {
                    bubbles: true, relatedTarget: document.body
                }))
                await new Promise(r => setTimeout(r, 3000))
                const v = card.querySelector('video.fr-zoom')
                return JSON.stringify({
                    hoverClass: card.className,
                    hasVideo: !!v,
                    src: v && v.dataset.src,
                    currentSrc: v && v.currentSrc,
                    paused: v && v.paused,
                    readyState: v && v.readyState,
                    currentTime: v && v.currentTime,
                    videoWidth: v && v.videoWidth,
                    videoHeight: v && v.videoHeight,
                    errorCode: v && v.error && v.error.code,
                    errorMsg: v && v.error && v.error.message
                })
            })()`)
            trace("SELFCHECK hover:", hover)

            // leaving the card must pause and rewind
            const after = await wc.executeJavaScript(`(async () => {
                const card = [...document.querySelectorAll('.card[data-iid]')]
                    .find(c => c.dataset.frMedia === 'video')
                if (!card) return 'no video card'
                card.dispatchEvent(new MouseEvent('mouseout', {
                    bubbles: true, relatedTarget: document.body
                }))
                await new Promise(r => setTimeout(r, 600))
                const v = card.querySelector('video.fr-zoom')
                return JSON.stringify({
                    classes: card.className,
                    paused: v && v.paused,
                    currentTime: v && v.currentTime
                })
            })()`)
            trace("SELFCHECK after-leave:", after)

            if (process.env.FR_SHOT) {
                try {
                    // re-hover so the screenshot shows the playing state
                    await wc.executeJavaScript(`(() => {
                        const card = [...document.querySelectorAll('.card[data-iid]')]
                            .find(c => c.dataset.frMedia === 'video')
                        card && card.dispatchEvent(new MouseEvent('mouseover', {
                            bubbles: true, relatedTarget: document.body
                        }))
                    })()`)
                    await new Promise(r => setTimeout(r, 1500))
                    const img = await wc.capturePage()
                    fs.writeFileSync(process.env.FR_SHOT, img.toPNG())
                    trace("screenshot written", process.env.FR_SHOT)
                } catch (e) {
                    trace("screenshot failed", e && e.message)
                }
            }

            // Refresh feedback: click the real refresh button, then read the
            // toast and capture it while it is still on screen.
            //
            // FR_SELFCHECK_DELETE=3 first drops that many stored articles so the
            // next fetch has something to re-insert; this exercises the
            // "added N" branch instead of the "nothing new" one. Test only.
            if (process.env.FR_SELFCHECK_DELETE) {
                const want = Number(process.env.FR_SELFCHECK_DELETE) || 3
                const removed = await wc.executeJavaScript(
                    `(async () => {
                        const rows = await window.db.execute(
                            'select _id from items order by date desc limit ${want}', [], 'all')
                        let n = 0
                        for (const row of rows) {
                            await window.db.execute(
                                'delete from items where _id = ?', [row[0]], 'run')
                            n++
                        }
                        return n
                    })()`
                )
                trace("SELFCHECK removed for test:", removed)
                await new Promise(r => setTimeout(r, 800))
            }

            const refreshGeom = await wc.executeJavaScript(`(() => {
                const icon = document.querySelector('[data-icon-name="Refresh"]')
                const btn = icon
                    ? icon.closest('button')
                    : document.querySelector('button[title*="刷新"], button[title*="Refresh"]')
                if (!btn) return 'no refresh button'
                const r = btn.getBoundingClientRect()
                return JSON.stringify({
                    x: Math.round(r.x + r.width / 2),
                    y: Math.round(r.y + r.height / 2),
                    disabled: !!btn.disabled
                })
            })()`)
            trace("SELFCHECK refresh button:", refreshGeom)
            if (
                typeof refreshGeom === "string" &&
                refreshGeom.startsWith("{")
            ) {
                const pos = JSON.parse(refreshGeom)
                if (pos.disabled) {
                    trace("SELFCHECK refresh: button disabled, skipped")
                } else {
                    wc.sendInputEvent({ type: "mouseMove", x: pos.x, y: pos.y })
                    wc.sendInputEvent({
                        type: "mouseDown",
                        x: pos.x,
                        y: pos.y,
                        button: "left",
                        clickCount: 1,
                    })
                    wc.sendInputEvent({
                        type: "mouseUp",
                        x: pos.x,
                        y: pos.y,
                        button: "left",
                        clickCount: 1,
                    })
                    // poll for the toast instead of guessing one delay
                    let toastText = "no toast"
                    let toastShot = false
                    for (let i = 0; i < 40; i++) {
                        await new Promise(r => setTimeout(r, 500))
                        toastText = await wc.executeJavaScript(`(() => {
                            const el = document.querySelector('.fr-toast')
                            return el ? el.textContent : 'no toast'
                        })()`)
                        if (toastText === "no toast") continue
                        // Measure it: text alone cannot prove it is visible.
                        const layout = await wc.executeJavaScript(`(() => {
                            const el = document.querySelector('.fr-toast')
                            if (!el) return 'gone'
                            const r = el.getBoundingClientRect()
                            const cs = getComputedStyle(el)
                            return JSON.stringify({
                                x: Math.round(r.x), y: Math.round(r.y),
                                w: Math.round(r.width), h: Math.round(r.height),
                                opacity: cs.opacity,
                                position: cs.position,
                                zIndex: cs.zIndex,
                                bg: cs.backgroundColor,
                                color: cs.color,
                                text: el.textContent
                            })
                        })()`)
                        trace("SELFCHECK toast layout:", layout)
                        if (process.env.FR_SHOT && !toastShot) {
                            try {
                                // let the fade-in finish before capturing
                                await new Promise(r => setTimeout(r, 600))
                                const img = await wc.capturePage()
                                fs.writeFileSync(
                                    process.env.FR_SHOT.replace(
                                        /\.png$/,
                                        ".toast.png"
                                    ),
                                    img.toPNG()
                                )
                                toastShot = true
                            } catch (e) {
                                /* keep the text result */
                            }
                        }
                        break
                    }
                    trace("SELFCHECK refresh toast:", toastText)
                    if (toastShot) trace("SELFCHECK toast screenshot saved")

                    // Second path: the per-source context menu entry 刷新.
                    // Wait for the first toast to clear, then drive the menu.
                    await new Promise(r => setTimeout(r, 3800))
                    const menuResult =
                        await wc.executeJavaScript(`(async () => {
                        const sleep = ms => new Promise(r => setTimeout(r, ms))
                        const items = [...document.querySelectorAll('[role="treeitem"], .fui-TreeItem')]
                        const src = items.find(el => /JoyReactor|GIF/i.test(el.textContent || ''))
                        if (!src) return 'no source item in sidebar'
                        src.dispatchEvent(new MouseEvent('contextmenu', {
                            bubbles: true, cancelable: true,
                            clientX: 120, clientY: 240
                        }))
                        await sleep(700)
                        const entries = [...document.querySelectorAll(
                            'button[role="menuitem"], .ms-ContextualMenu-link, [role="menuitem"]')]
                        const labels = entries.map(e => (e.textContent || '').trim()).filter(Boolean)
                        const ref = entries.find(e =>
                            /刷新|refresh/i.test((e.textContent || '')
                                .replace(/[\u200b-\u200f\ufeff]/g, '').trim()))
                        if (!ref) return 'menu entries: ' + labels.join(' | ')
                        ref.dispatchEvent(new MouseEvent('click', {bubbles: true}))
                        return 'clicked refresh'
                    })()`)
                    trace("SELFCHECK context-menu refresh:", menuResult)
                    if (menuResult === "clicked refresh") {
                        let menuToast = "no toast"
                        for (let i = 0; i < 40; i++) {
                            await new Promise(r => setTimeout(r, 500))
                            menuToast = await wc.executeJavaScript(`(() => {
                                const el = document.querySelector('.fr-toast')
                                return el ? el.textContent : 'no toast'
                            })()`)
                            if (menuToast !== "no toast") break
                        }
                        trace("SELFCHECK context-menu toast:", menuToast)
                    }
                }
            }
        } catch (e) {
            trace("SELFCHECK failed", e && (e.stack || e.message))
        }
    }, delay)
}
