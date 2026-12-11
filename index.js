/**
 * dsh-shot — host half.
 *
 * Owns the capture plumbing, the global hotkey, the pin-to-screen windows and
 * the local HTTP surface the client half talks to. Everything here is plain
 * Node plus whatever the OS already ships: `screencapture`/`osascript` and a
 * small Swift companion on macOS, PowerShell on Windows. No build step and no
 * runtime dependency for either platform.
 *
 * Routes (all under `/dsh-shot/api`, guarded by the harness connection fence):
 *   GET  status             capability report: electron / hotkey / save dir
 *   GET  pending            one-shot: a capture produced by the global hotkey
 *   POST capture            -> PNG bytes (screencapture already saved it)
 *   POST copy               raw PNG body -> PNG on the macOS clipboard
 *   POST save?name=         raw PNG body -> file under the save directory
 *   POST pin?name=          raw PNG body -> always-on-top window (Electron only)
 *   POST reveal?name=       show a saved capture in Finder
 *   DELETE file/<name>      delete a saved capture
 *   GET  history?limit=     saved captures, newest first
 *   GET  file/<name>        one saved capture as image/png
 *
 * Tool: `screenshot` (region / window / screen) -> image content block for the model.
 */

import { spawn } from 'node:child_process'
import { watchFile, unwatchFile } from 'node:fs'
import { access, mkdir, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-shot'
export const inject = ['webServer', 'connection', 'tools']

const ROUTE = '/dsh-shot/api'
/** Bumped by hand; the panel shows it so a stale client bundle is obvious. */
const PLUGIN_VERSION = '1.5.1'
const SCREENCAPTURE = '/usr/sbin/screencapture'
const OSASCRIPT = '/usr/bin/osascript'
const OPEN = '/usr/bin/open'
const MAX_BODY = 64 * 1024 * 1024
const HISTORY_LIMIT = 300
const HISTORY_PAGE = 60
const CAPTURE_MODES = new Set(['region', 'window', 'screen'])
const IS_WINDOWS = process.platform === 'win32'
/** Windows needs a different hotkey: macOS modifiers do not exist there. */
const DEFAULT_HOTKEY = process.env.DSH_SHOT_HOTKEY || (IS_WINDOWS ? 'Control+Alt+S' : 'Control+Option+S')

/** Loaded lazily so macOS never imports the Windows backend. */
let windowsModule
async function winmod() {
  if (!windowsModule) windowsModule = await import('./platform-windows.mjs')
  return windowsModule
}
/** A hotkey capture nobody picked up within a minute is stale. */
const PENDING_TTL = 60_000

/** Lazily resolved, cached save directory (with a writable fallback). */
let saveDirPromise
async function saveDir() {
  if (saveDirPromise) return saveDirPromise
  saveDirPromise = (async () => {
    if (IS_WINDOWS) return (await winmod()).saveDir()
    const preferred = join(homedir(), 'Pictures', 'DSH 截图')
    try {
      await mkdir(preferred, { recursive: true })
      return preferred
    } catch {
      const fallback = join(tmpdir(), 'dsh-shot')
      await mkdir(fallback, { recursive: true })
      return fallback
    }
  })()
  return saveDirPromise
}

// ---------------------------------------------------------------- native helper
//
// The plugin runs inside the harness' Node worker, which has no Electron main
// process (no globalShortcut, no BrowserWindow), so the two jobs that are only
// possible natively are delegated to a small Swift binary shipped in
// `helpers/bin/`. It is deliberately dumb and channel-free: it watches and
// writes flat files in ~/Library/Application Support/dsh-shot/, so nothing here
// needs a socket, a port or an auth token.

const HELPER = join(dirname(fileURLToPath(import.meta.url)), 'helpers', 'bin', 'dsh-shot-helper')

let supportDirPromise
/** Shared scratch directory for the helper's trigger/command files. */
async function supportDir() {
  if (IS_WINDOWS) return (await winmod()).supportDir()
  if (supportDirPromise) return supportDirPromise
  supportDirPromise = (async () => {
    const dir = join(homedir(), 'Library', 'Application Support', 'dsh-shot')
    await mkdir(dir, { recursive: true })
    return dir
  })()
  return supportDirPromise
}

async function fileExists(path) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

const helper = { available: false, running: false, pid: 0, reason: '' }

/** The pid the helper wrote for itself, if that process is still alive. */
async function liveHelperPid() {
  try {
    const dir = await supportDir()
    const text = await readFile(join(dir, 'helper.pid'), 'utf8')
    const pid = Number.parseInt(text.trim(), 10)
    if (!Number.isInteger(pid) || pid <= 0) return 0
    process.kill(pid, 0)
    return pid
  } catch {
    return 0
  }
}

/**
 * Start the companion if it is not already up. Detached on purpose: the helper
 * outlives plugin reloads, and its own pid guard makes a duplicate spawn a no-op.
 */
async function ensureHelper() {
  if (IS_WINDOWS) {
    const dir = await supportDir()
    const started = await (await winmod()).startCompanion(dir, hotkey.accelerator)
    helper.available = true
    helper.running = started.running
    helper.pid = started.pid
    helper.reason = ''
    return started.running
  }
  helper.available = await fileExists(HELPER)
  if (!helper.available) {
    helper.reason = 'helper-missing'
    return false
  }
  const existing = await liveHelperPid()
  if (existing) {
    helper.running = true
    helper.pid = existing
    helper.reason = ''
    return true
  }
  const dir = await supportDir()
  const child = spawn(HELPER, ['--hotkey', hotkey.accelerator], {
    cwd: dir,
    detached: true,
    stdio: 'ignore',
  })
  // A binary built for another CPU architecture fails here (ENOEXEC) instead
  // of starting. Without a listener that error event would reach the process
  // and take the host down, so a missing companion has to be a soft failure.
  child.on('error', () => {
    helper.running = false
    helper.pid = 0
    helper.available = false
    helper.reason = 'helper-unusable'
  })
  child.unref()
  helper.running = true
  helper.pid = child.pid ?? 0
  helper.reason = ''
  return true
}

async function stopHelper() {
  if (IS_WINDOWS) {
    await (await winmod()).stopCompanion(await supportDir())
    helper.running = false
    helper.pid = 0
    return
  }
  const pid = await liveHelperPid()
  if (pid) {
    try {
      process.kill(pid, 'SIGTERM')
    } catch {
      // Already gone.
    }
  }
  helper.running = false
  helper.pid = 0
}

// ------------------------------------------------------------------- hotkey state

const hotkey = {
  accelerator: DEFAULT_HOTKEY,
  registered: false,
  reason: '',
}
let pendingCapture = null
let pendingAt = 0

function takePending() {
  if (!pendingCapture) return null
  if (Date.now() - pendingAt > PENDING_TTL) {
    pendingCapture = null
    return null
  }
  const value = pendingCapture
  pendingCapture = null
  return value
}

/** Bring the harness to the front so the client can show the fresh capture. */
async function activateApp() {
  // Windows brings the harness forward on its own when the panel opens; there
  // is no scriptable "activate" and no need for one.
  if (IS_WINDOWS) return true
  const scripts = [
    'tell application "DeepSeek Harness" to activate',
    'tell application id "ai.deepseek.harness" to activate',
  ]
  for (const script of scripts) {
    const result = await run(OSASCRIPT, ['-e', script]).catch(() => null)
    if (result && result.code === 0) return true
  }
  const fallback = await run(OPEN, ['-a', 'DeepSeek Harness']).catch(() => null)
  return Boolean(fallback && fallback.code === 0)
}

/**
 * Hand the "selection is over" signal to the companion, which owns AppKit
 * activation. A file is the whole protocol: no sockets, no permissions.
 */
async function markCaptureDone(outcome) {
  try {
    const dir = await supportDir()
    await writeFile(join(dir, 'capture.done'), `${Date.now()}\t${outcome}\n`, 'utf8')
  } catch {
    // The companion falls back to an 8s timeout, so this stays non-fatal.
  }
}

/** Tail of the companion's own log, surfaced in the panel's diagnostics line. */
async function readHelperLog(lines = 6) {
  try {
    const dir = await supportDir()
    const text = await readFile(join(dir, 'helper.log'), 'utf8')
    return text.trim().split('\n').filter(Boolean).slice(-lines)
  } catch {
    return []
  }
}

/**
 * Tell the user the shot is on the clipboard without bringing any window
 * forward. Notification Centre is the one surface that works while the user
 * stays in whatever app they were in.
 */
async function notifyCopied() {
  if (IS_WINDOWS) return
  const script = 'display notification "已复制到剪贴板，按 ⌘V 粘贴" with title "截图已保存"'
  await run(OSASCRIPT, ['-e', script]).catch(() => null)
}

/** When the companion last reported a hotkey press, in epoch ms (0 = never). */
async function lastHotkeyAt() {
  try {
    const dir = await supportDir()
    const info = await stat(join(dir, 'hotkey.trigger'))
    return Math.round(info.mtimeMs)
  } catch {
    return 0
  }
}

async function fireHotkeyCapture() {
  if (pendingCapture) return
  let outcome = 'cancelled'
  try {
    const result = await capture({ mode: 'region', delay: 0 })
    if (result.cancelled) return
    // Grabbing a piece of *another* app is the common case: paste it into a
    // chat, a doc, a ticket. So the image goes to the clipboard and the save
    // directory right away, and the harness stops stealing focus. The editor
    // stays available behind an opt-in toggle in the panel.
    if (result.buffer) {
      await copyToClipboard(result.buffer).catch(() => {})
      await writeFile(join(await saveDir(), result.name), result.buffer).catch(() => {})
      await notifyCopied()
    }
    pendingCapture = {
      name: result.name,
      path: result.path,
      url: `${ROUTE}/file/${encodeURIComponent(result.name)}`,
      width: result.width ?? 0,
      height: result.height ?? 0,
      at: Date.now(),
    }
    pendingAt = Date.now()
    outcome = 'ok'
  } catch (error) {
    outcome = `failed: ${error?.message ?? error}`
    // A failed hotkey capture stays silent in the UI, but the log keeps it.
  } finally {
    // Tell the companion the interactive selection is over so it can bring the
    // harness forward. Without this handshake the user selects a region and
    // then stares at the other app, certain the hotkey did nothing.
    await markCaptureDone(outcome)
  }
}

/**
 * Boot the helper and watch its trigger file. Returns a cleanup function that
 * stops both, so disabling the plugin really releases the hotkey.
 */
async function startHotkey() {
  let watching = null
  try {
    const started = await ensureHelper()
    hotkey.registered = started
    if (started) {
      const dir = await supportDir()
      const trigger = join(dir, 'hotkey.trigger')
      let last = 0
      watchFile(trigger, { interval: 250, persistent: false }, (curr) => {
        const stamp = curr.mtimeMs || 0
        if (stamp === last) return
        last = stamp
        void fireHotkeyCapture()
      })
      watching = trigger
      hotkey.reason = ''
      // Let the companion settle, then trust what it actually achieved.
      const state = await waitForHelperState(1200)
      if (state) {
        hotkey.registered = state.hotkeyRegistered === true
        if (!hotkey.registered) hotkey.reason = 'taken'
      } else {
        // The companion never wrote its report: wrong architecture, or it died
        // on start. Capture still works, only the global hotkey is missing.
        hotkey.registered = false
        hotkey.reason = 'helper-unusable'
      }
    } else {
      hotkey.reason = helper.reason || 'helper-missing'
    }
  } catch (error) {
    hotkey.registered = false
    hotkey.reason = `start-failed: ${error?.message ?? error}`
  }
  return async () => {
    if (watching) unwatchFile(watching)
    hotkey.registered = false
    await stopHelper()
  }
}

/** The companion's own report, or null when it has not written one yet. */
async function readHelperState() {
  try {
    const dir = await supportDir()
    const text = await readFile(join(dir, 'helper.state.json'), 'utf8')
    const parsed = JSON.parse(text)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

/** Poll for the state file: the helper writes it moments after it starts. */
async function waitForHelperState(timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const state = await readHelperState()
    if (state) return state
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  return null
}

// ------------------------------------------------------------------- file helpers

function pad2(value) {
  return String(value).padStart(2, '0')
}

/** `2026-12-10 14-08-31.png` in local time. */
function captureFileName(date = new Date()) {
  const day = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
  const time = `${pad2(date.getHours())}-${pad2(date.getMinutes())}-${pad2(date.getSeconds())}`
  return `${day} ${time}.png`
}

/** Read width/height straight out of a PNG IHDR chunk. */
function pngSize(buffer) {
  if (buffer.length < 24) return {}
  if (buffer.readUInt32BE(0) !== 0x89504e47) return {}
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

/** Spawn one child process and collect its output; `signal` kills it on abort. */
function run(file, args, signal) {
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawn(file, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      reject(error)
      return
    }
    let stdout = Buffer.alloc(0)
    let stderr = ''
    child.stdout?.on('data', (chunk) => { stdout = Buffer.concat([stdout, chunk]) })
    child.stderr?.on('data', (chunk) => { stderr += chunk.toString() })
    const abort = () => { try { child.kill('SIGTERM') } catch { /* already gone */ } }
    if (signal) {
      if (signal.aborted) abort()
      else signal.addEventListener('abort', abort, { once: true })
    }
    child.on('error', (error) => {
      signal?.removeEventListener('abort', abort)
      reject(error)
    })
    child.on('close', (code, sig) => {
      signal?.removeEventListener('abort', abort)
      resolve({ code, signal: sig, stdout, stderr })
    })
  })
}

/**
 * One capture at a time: `screencapture -i` refuses to run two interactive
 * captures at once, and a queued capture is friendlier than a hard failure.
 */
let captureChain = Promise.resolve()
function capture(options, signal) {
  const job = () => captureNow(options, signal)
  const queued = captureChain.then(job, job)
  captureChain = queued.then(() => undefined, () => undefined)
  return queued
}

async function captureNow({ mode, delay = 0, display }, signal) {
  if (!CAPTURE_MODES.has(mode)) throw badRequest(`unknown capture mode "${String(mode)}"`)
  if (IS_WINDOWS) {
    const mod = await winmod()
    return mod.capture({ mode, delay, display }, { saveDir: await mod.saveDir(), name: captureFileName() })
  }
  const dir = await saveDir()
  const file = join(dir, captureFileName())
  const args = []
  if (mode === 'region') args.push('-i')
  else if (mode === 'window') args.push('-i', '-W')
  args.push('-o', '-x', '-t', 'png')
  const wait = Number(delay)
  if (Number.isFinite(wait) && wait > 0) args.push('-T', String(Math.min(Math.round(wait), 30)))
  if (Number.isInteger(display)) args.push('-D', String(display))
  args.push(file)
  const result = await run(SCREENCAPTURE, args, signal)
  let buffer
  try {
    buffer = await readFile(file)
  } catch {
    buffer = undefined
  }
  if (!buffer || buffer.length === 0) {
    if (result.code !== 0 && result.stderr.trim()) {
      const message = result.stderr.trim().split('\n').pop() ?? ''
      throw captureFailure(message)
    }
    // `screencapture -i` exits without a file when the user presses Esc.
    return { cancelled: true }
  }
  return { cancelled: false, buffer, name: basename(file), path: file, ...pngSize(buffer) }
}

function captureFailure(message) {
  const permission = /not authorized|permission|denied|cannot capture/i.test(message)
  const error = new Error(permission
    ? '屏幕录制权限不足：请在「系统设置 → 隐私与安全性 → 屏幕录制」里勾选 DeepSeek Harness 后重启应用'
    : `截图失败：${message || 'screencapture 未返回结果'}`)
  error.statusCode = 500
  error.code = permission ? 'permission' : 'capture'
  return error
}

function badRequest(message) {
  const error = new Error(message)
  error.statusCode = 400
  error.code = 'bad_request'
  return error
}

function json(res, status, payload) {
  if (res.headersSent) return
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': 'no-store',
  })
  res.end(body)
}

function png(res, buffer, headers = {}) {
  if (res.headersSent) return
  res.writeHead(200, {
    'content-type': 'image/png',
    'content-length': String(buffer.length),
    'cache-control': 'no-store',
    ...headers,
  })
  res.end(buffer)
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) {
      const error = new Error('截图数据太大')
      error.statusCode = 413
      throw error
    }
    chunks.push(chunk)
  }
  if (chunks.length === 0) throw badRequest('请求体为空')
  return Buffer.concat(chunks)
}

/** Sanitize a client supplied file name; keep CJK, spaces, dashes and dots. */
function safeName(raw) {
  const cleaned = String(raw ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim()
  const stem = cleaned.replace(/\.png$/i, '').slice(0, 120) || captureFileName().replace(/\.png$/, '')
  return `${stem}.png`
}

/** Resolve `name` to an existing PNG inside the save directory, or throw 404. */
async function resolveSaved(raw) {
  const fileName = basename(String(raw ?? ''))
  if (!fileName || fileName !== String(raw ?? '') || !fileName.toLowerCase().endsWith('.png')) {
    throw badRequest('文件名不合法')
  }
  const dir = await saveDir()
  const target = join(dir, fileName)
  try {
    await stat(target)
  } catch {
    const error = new Error('截图不存在')
    error.statusCode = 404
    error.code = 'not_found'
    throw error
  }
  return { dir, fileName, target }
}

/**
 * Clipboard write through osascript: `read ... as «class PNGf»` writes a real
 * PNG flavor, which the DSH composer accepts on paste.
 */
async function copyToClipboard(buffer, signal) {
  const file = join(tmpdir(), `dsh-shot-clipboard-${process.pid}-${Date.now()}.png`)
  if (IS_WINDOWS) {
    try {
      await (await winmod()).copyToClipboard(buffer, file)
    } finally {
      await unlink(file).catch(() => {})
    }
    return
  }
  await writeFile(file, buffer)
  try {
    const escaped = file.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    const script = `set the clipboard to (read (POSIX file "${escaped}") as «class PNGf»)`
    const result = await run(OSASCRIPT, ['-e', script], signal)
    if (result.code !== 0) {
      const message = result.stderr.trim().split('\n')[0] ?? 'osascript 失败'
      const error = new Error(`写入剪贴板失败：${message}`)
      error.statusCode = 500
      throw error
    }
  } finally {
    await unlink(file).catch(() => {})
  }
}

async function listHistory(limit) {
  const dir = await saveDir()
  let entries = []
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return []
  }
  const items = []
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.png')) continue
    if (entry.name.startsWith('.')) continue
    try {
      const info = await stat(join(dir, entry.name))
      items.push({ name: entry.name, size: info.size, mtime: info.mtimeMs })
    } catch {
      // A capture that vanished between readdir and stat is not an error.
    }
  }
  items.sort((a, b) => b.mtime - a.mtime)
  const capped = Math.max(1, Math.min(Number(limit) || HISTORY_PAGE, HISTORY_LIMIT))
  return items.slice(0, capped).map((item) => ({
    ...item,
    url: `${ROUTE}/file/${encodeURIComponent(item.name)}`,
  }))
}

// ---------------------------------------------------------------------- pin window

let pinSeq = 0

/**
 * Float a copy of the image above every other app, CleanShot-X style. The
 * companion owns the window itself; we only hand it a PNG path.
 */
async function pinToScreen(buffer, name) {
  if (IS_WINDOWS) {
    if (!(await ensureHelper())) {
      const error = new Error('贴图需要本机助手程序，请重新安装 dsh-shot 插件')
      error.statusCode = 501
      error.code = 'unsupported'
      throw error
    }
    const mod = await winmod()
    const dir = await supportDir()
    const imageFile = join(dir, `pin-${Date.now()}.png`)
    await writeFile(imageFile, buffer)
    await mod.pin(dir, imageFile, name)
    const size = pngSize(buffer)
    return { pinned: true, path: imageFile, width: size.width || 0, height: size.height || 0 }
  }
  if (!(await ensureHelper())) {
    const error = new Error('贴图需要本机助手程序，请重新安装 dsh-shot 插件')
    error.statusCode = 501
    error.code = 'unsupported'
    throw error
  }
  const dir = await supportDir()
  const seq = pinSeq++
  const stem = `pin-${Date.now()}-${seq}`
  const imageFile = join(dir, `${stem}.png`)
  await writeFile(imageFile, buffer)

  // Write-then-rename: the helper only ever sees a complete command file.
  const command = join(dir, 'pin.json')
  const temp = `${command}.${seq}.tmp`
  const payload = { action: 'pin', path: imageFile, name: name || stem, at: Date.now() }
  await writeFile(temp, JSON.stringify(payload), 'utf8')
  await rename(temp, command)

  const size = pngSize(buffer)
  return { pinned: true, path: imageFile, width: size.width || 0, height: size.height || 0 }
}

/** Close every pin window the companion may have open. */
async function closePins() {
  if (IS_WINDOWS) {
    if (!helper.running) return
    await (await winmod()).closePins(await supportDir())
    return
  }
  if (!helper.running) return
  const dir = await supportDir()
  const command = join(dir, 'pin.json')
  const temp = `${command}.close.tmp`
  await writeFile(temp, JSON.stringify({ action: 'closeAll', at: Date.now() }), 'utf8')
  await rename(temp, command)
}

// ------------------------------------------------------------------------- routes

/**
 * Connection fence: the same admission check the harness uses for its own
 * routes. `requestRejection` is the modern API; `admit` is the fallback.
 */
function createGuard(ctx) {
  let authProvider
  ctx.inject(['connection.authentication'], (inner) => {
    authProvider = inner.connection.authentication
  })
  return (req) => {
    const connection = ctx.connection
    if (connection === undefined) return true
    if (typeof connection.requestRejection === 'function') {
      return connection.requestRejection(req) === undefined
    }
    if (authProvider !== undefined && typeof authProvider.requestRejection === 'function') {
      return authProvider.requestRejection(req) === undefined
    }
    if (typeof connection.admit === 'function') {
      const verdict = connection.admit(req)
      if (verdict === undefined || verdict === null) return true
      return typeof verdict === 'object' ? !('rejection' in verdict) : Boolean(verdict)
    }
    return true
  }
}

async function handle(ctx, guard, req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': req.headers.origin ?? '*',
      'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
      'access-control-allow-headers': 'content-type',
      'access-control-allow-credentials': 'true',
      'access-control-max-age': '600',
    })
    res.end()
    return
  }
  if (!guard(req)) {
    json(res, 403, { ok: false, error: { code: 'forbidden', message: 'forbidden' } })
    return
  }

  const url = new URL(req.url ?? '/', 'http://dsh.local')
  const action = url.pathname.startsWith(`${ROUTE}/`) ? url.pathname.slice(ROUTE.length + 1) : ''
  const signal = undefined

  try {
    if (action === 'status' && req.method === 'GET') {
      const state = await readHelperState()
      const registered = state ? state.hotkeyRegistered === true : hotkey.registered
      const effective = state?.accelerator || hotkey.accelerator
      json(res, 200, {
        ok: true,
        value: {
          version: PLUGIN_VERSION,
          helper: {
            available: helper.available || (await fileExists(HELPER)),
            running: helper.running,
            pid: helper.pid,
            reason: helper.reason,
          },
          pin: helper.running,
          hotkey: effective,
          hotkeyRegistered: registered,
          hotkeyReason: registered ? '' : (hotkey.reason || 'taken'),
          pending: Boolean(pendingCapture),
          dir: await saveDir(),
          // Diagnostics: the exact reasons a hotkey can look dead.
          axTrusted: state?.axTrusted === true,
          monitorsArmed: state?.monitors === true,
          lastHotkeyAt: await lastHotkeyAt(),
          helperLog: await readHelperLog(),
        },
      })
      return
    }

    if (action === 'activate' && req.method === 'POST') {
      // Only used when the user opted into "open the editor after a hotkey
      // shot"; the default path never pulls the harness forward.
      const activated = await activateApp()
      json(res, 200, { ok: true, value: { activated } })
      return
    }

    if (action === 'pending' && req.method === 'GET') {
      json(res, 200, { ok: true, value: { capture: takePending() } })
      return
    }

    if (action === 'capture' && req.method === 'POST') {
      let payload = {}
      try {
        const body = await readBody(req)
        payload = JSON.parse(body.toString('utf8'))
      } catch {
        payload = {}
      }
      const result = await capture({
        mode: String(payload.mode ?? 'region'),
        delay: Number(payload.delay ?? 0),
        display: Number.isInteger(payload.display) ? payload.display : undefined,
      }, signal)
      if (result.cancelled) {
        json(res, 200, { ok: true, value: { cancelled: true } })
        return
      }
      png(res, result.buffer, {
        'x-dsh-shot-name': encodeURIComponent(result.name),
        'x-dsh-shot-path': encodeURIComponent(result.path),
        'x-dsh-shot-width': String(result.width ?? 0),
        'x-dsh-shot-height': String(result.height ?? 0),
      })
      return
    }

    if (action === 'copy' && req.method === 'POST') {
      const buffer = await readBody(req)
      await copyToClipboard(buffer, signal)
      json(res, 200, { ok: true, value: { copied: true } })
      return
    }

    if (action === 'save' && req.method === 'POST') {
      const buffer = await readBody(req)
      const dir = await saveDir()
      const fileName = safeName(url.searchParams.get('name'))
      const target = join(dir, fileName)
      await writeFile(target, buffer)
      json(res, 200, { ok: true, value: { name: fileName, path: target, size: buffer.length, ...pngSize(buffer) } })
      return
    }

    if (action === 'pin' && req.method === 'POST') {
      const buffer = await readBody(req)
      const value = await pinToScreen(buffer, safeName(url.searchParams.get('name')))
      json(res, 200, { ok: true, value })
      return
    }

    if (action === 'reveal' && req.method === 'POST') {
      const { target } = await resolveSaved(url.searchParams.get('name'))
      const result = await run(OPEN, ['-R', target])
      if (result.code !== 0) throw new Error(result.stderr.trim() || '无法在访达中显示')
      json(res, 200, { ok: true, value: { revealed: true } })
      return
    }

    if (action === 'history' && req.method === 'GET') {
      const limit = Number(url.searchParams.get('limit') ?? HISTORY_PAGE)
      json(res, 200, { ok: true, value: { items: await listHistory(limit), dir: await saveDir() } })
      return
    }

    if (action.startsWith('file/') && (req.method === 'GET' || req.method === 'DELETE')) {
      const requested = decodeURIComponent(action.slice('file/'.length))
      if (req.method === 'DELETE') {
        const { target } = await resolveSaved(requested)
        await unlink(target)
        json(res, 200, { ok: true, value: { deleted: true, name: requested } })
        return
      }
      const { target } = await resolveSaved(requested)
      png(res, await readFile(target))
      return
    }

    json(res, 404, { ok: false, error: { code: 'not_found', message: `未知接口 ${action}` } })
  } catch (error) {
    const status = Number.isInteger(error?.statusCode) ? error.statusCode : 500
    json(res, status, {
      ok: false,
      error: { code: error?.code ?? 'internal', message: error?.message ?? String(error) },
    })
  }
}

/** Register the model-facing `screenshot` tool. */
function registerTool(ctx) {
  return ctx.effect(() => ctx.tools.register({
    name: 'screenshot',
    description: 'Capture the local macOS screen and return the image itself. '
      + 'Modes: region (the user drags a rectangle), window (the user clicks a window), '
      + 'screen (the whole display, no interaction). Interactive modes block until the user '
      + 'picks an area or presses Esc; the call resolves cancelled in that case. '
      + 'Captures are also saved to ~/Pictures/DSH 截图. Use this when the answer depends on what '
      + 'is currently visible on screen; never guess screen contents.',
    parameters: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['region', 'window', 'screen'],
          description: 'region = user selects a rectangle (default); window = user clicks a window; screen = whole display without interaction.',
        },
        delay: {
          type: 'number',
          description: 'Seconds to wait before capturing, for menus that close on focus change. Default 0.',
        },
        display: {
          type: 'integer',
          description: 'Display index to capture (1-based) on a multi-display Mac. Omit for the main display.',
        },
      },
      required: [],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          cancelled: { type: 'boolean', description: 'True when the user pressed Esc instead of selecting an area.' },
          path: { type: 'string', description: 'Absolute path of the saved PNG.' },
          width: { type: 'integer' },
          height: { type: 'integer' },
          image: { type: 'object', additionalProperties: true, description: 'Durable attachment reference for the image block.' },
        },
        required: [],
      },
      render: (_args, value) => {
        if (!value || value.cancelled) {
          return [{ type: 'text', text: '用户取消了截图（没有选择区域）。' }]
        }
        const size = value.width && value.height ? `${value.width}x${value.height} px` : 'image'
        const blocks = [{ type: 'text', text: `<path>${value.path}</path>\n<type>image</type>\n<content>\n${size}, saved by dsh-shot\n</content>` }]
        if (value.image) blocks.push({ type: 'image', attachment: value.image })
        return blocks
      },
      presentationMeta: (_args, value) => (value?.path ? { path: value.path } : {}),
    },
    async execute(args, exec) {
      const result = await capture({
        mode: String(args?.mode ?? 'region'),
        delay: Number(args?.delay ?? 0),
        display: Number.isInteger(args?.display) ? args.display : undefined,
      }, exec?.signal)
      if (result.cancelled) return { cancelled: true }

      const attachments = ctx.get?.('attachments') ?? ctx.attachments
      let image
      if (attachments && typeof attachments.saveImage === 'function') {
        try {
          image = await attachments.saveImage({
            data: new Uint8Array(result.buffer),
            mediaType: 'image/png',
            name: result.name,
          })
        } catch {
          // The tool still reports the saved file when the attachment store refuses it.
        }
      }
      return {
        path: result.path,
        width: result.width,
        height: result.height,
        ...(image === undefined ? {} : { image }),
      }
    },
  }))
}

export function apply(ctx) {
  const guard = createGuard(ctx)
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: ROUTE,
    handler: (req, res) => handle(ctx, guard, req, res),
  }))
  ctx.effect(() => {
    let disposed = false
    let stop = async () => {}
    void startHotkey().then((cleanup) => {
      if (disposed) void cleanup()
      else stop = cleanup
    })
    return () => {
      disposed = true
      void stop()
    }
  })
  registerTool(ctx)
}
