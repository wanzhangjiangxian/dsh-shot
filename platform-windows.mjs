// Windows backend for dsh-shot.
//
// The plugin runs in the harness' Node worker — there is no Electron main
// process to borrow `desktopCapturer`, `globalShortcut` or `clipboard` from —
// so everything here goes through Windows' own PowerShell, which ships with
// the OS and needs no install step.
//
// Two scripts do the work:
//   helpers/windows/capture.ps1   one-shot: screen grab, or the OS snip overlay
//   helpers/windows/companion.ps1 long-running: global hotkey + always-on-top pins
//
// Both are handed to PowerShell as base64 (-EncodedCommand) rather than as
// -File, because inline code is not subject to ExecutionPolicy.
import { spawn } from 'node:child_process'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const CAPTURE_SCRIPT = join(HERE, 'helpers', 'windows', 'capture.ps1')
const COMPANION_SCRIPT = join(HERE, 'helpers', 'windows', 'companion.ps1')

/** Overridable for diagnostics: a full path to powershell.exe. */
const SHELL = process.env.DSH_SHOT_POWERSHELL || 'powershell.exe'

function encode(script) {
  // PowerShell -EncodedCommand wants UTF-16LE base64.
  const encoded = Buffer.from(script, 'utf16le').toString('base64')
  // Windows caps a command line at 32767 characters. Past that PowerShell never
  // starts and the only symptom is "the hotkey does nothing", so fail loudly.
  if (encoded.length > 30000) {
    throw new Error(`PowerShell 脚本编码后 ${encoded.length} 字符，超过 Windows 命令行上限`)
  }
  return encoded
}

function shellArgs(script) {
  return ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encode(script)]
}

/** PNG header walk: width/height live in the IHDR chunk. */
function pngSize(buffer) {
  if (!buffer || buffer.length < 24) return {}
  if (buffer.readUInt32BE(0) !== 0x89504e47) return {}
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

async function readScript(path) {
  return readFile(path, 'utf8')
}

/**
 * Run a one-shot capture. Resolves {cancelled} or {cancelled:false, buffer, ...}.
 */
export async function capture({ mode, delay = 0, display }, { saveDir, name }) {
  const file = join(saveDir, name)
  const script = await readScript(CAPTURE_SCRIPT)
  const result = await new Promise((resolve, reject) => {
    const child = spawn(SHELL, shellArgs(script), {
      env: {
        ...process.env,
        DSH_SHOT_MODE: mode === 'screen' ? 'screen' : mode === 'window' ? 'window' : 'region',
        DSH_SHOT_OUT: file,
        DSH_SHOT_DELAY: String(Math.max(0, Math.min(Number(delay) || 0, 30))),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let stderr = ''
    child.stdout?.on('data', () => {})
    child.stderr?.on('data', (chunk) => { stderr += chunk.toString() })
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, stderr }))
  })

  if (result.code === 2) return { cancelled: true }

  let buffer
  try {
    buffer = await readFile(file)
  } catch {
    buffer = undefined
  }

  if (!buffer || buffer.length === 0) {
    if (result.code !== 0) {
      const detail = (result.stderr || '').trim().split('\n').pop() || 'PowerShell 未返回结果'
      const error = new Error(`截图失败：${detail}`)
      error.statusCode = 500
      error.code = 'capture'
      throw error
    }
    return { cancelled: true }
  }

  return { cancelled: false, buffer, name, path: file, ...pngSize(buffer) }
}

/** Put a PNG on the clipboard via the .NET clipboard API. */
export async function copyToClipboard(buffer, file) {
  await writeFile(file, buffer)
  const script = [
    'Add-Type -AssemblyName System.Windows.Forms',
    'Add-Type -AssemblyName System.Drawing',
    '$img = [System.Drawing.Image]::FromFile($env:DSH_SHOT_IMAGE)',
    'try { [System.Windows.Forms.Clipboard]::SetImage($img) } finally { $img.Dispose() }',
  ].join('\n')

  const result = await new Promise((resolve, reject) => {
    const child = spawn(SHELL, shellArgs(script), {
      env: { ...process.env, DSH_SHOT_IMAGE: file },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let stderr = ''
    child.stderr?.on('data', (chunk) => { stderr += chunk.toString() })
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, stderr }))
  })

  if (result.code !== 0) {
    const error = new Error(`写入剪贴板失败：${(result.stderr || '').trim().split('\n')[0] || '未知错误'}`)
    error.statusCode = 500
    throw error
  }
}

/** %LOCALAPPDATA%\dsh-shot — the Windows twin of the macOS support dir. */
export async function supportDir() {
  const base = process.env.LOCALAPPDATA || process.env.APPDATA || process.env.USERPROFILE
  const dir = join(base || '.', 'dsh-shot')
  await mkdir(dir, { recursive: true })
  return dir
}

/** Pictures\DSH 截图, with a temp fallback when the folder is not writable. */
export async function saveDir() {
  const base = process.env.USERPROFILE
  const preferred = base ? join(base, 'Pictures', 'DSH 截图') : null
  if (preferred) {
    try {
      await mkdir(preferred, { recursive: true })
      return preferred
    } catch {
      // fall through
    }
  }
  const fallback = join(process.env.TEMP || process.env.TMP || '.', 'dsh-shot')
  await mkdir(fallback, { recursive: true })
  return fallback
}

/** Is the companion process recorded in `<dir>/helper.pid` still alive? */
export async function liveCompanionPid(dir) {
  try {
    const pid = Number((await readFile(join(dir, 'helper.pid'), 'utf8')).trim())
    if (!Number.isInteger(pid) || pid <= 0) return 0
    process.kill(pid, 0)
    return pid
  } catch {
    return 0
  }
}

/** Start the hotkey / pin companion. Detached: it outlives plugin reloads. */
export async function startCompanion(dir, hotkey) {
  const existing = await liveCompanionPid(dir)
  if (existing) return { running: true, pid: existing }

  const script = await readScript(COMPANION_SCRIPT)
  const child = spawn(SHELL, shellArgs(script), {
    env: { ...process.env, DSH_SHOT_DIR: dir, DSH_SHOT_HOTKEY: hotkey },
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  })
  child.on('error', () => {})
  child.unref()
  return { running: true, pid: child.pid ?? 0 }
}

export async function stopCompanion(dir) {
  const pid = await liveCompanionPid(dir)
  if (!pid) return
  try {
    spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).unref()
  } catch {
    try { process.kill(pid) } catch { /* already gone */ }
  }
}

/** Wait until the companion writes its state file, or give up. */
export async function waitForState(dir, timeoutMs) {
  const file = join(dir, 'helper.state.json')
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      await stat(file)
      return JSON.parse(await readFile(file, 'utf8'))
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 120))
    }
  }
  return null
}

/** Ask the companion to float an image above every window. */
export async function pin(dir, imageFile, name) {
  const command = join(dir, 'pin.json')
  const temp = `${command}.${Date.now()}.tmp`
  const payload = { action: 'pin', path: imageFile, name: name || '', at: Date.now() }
  await writeFile(temp, JSON.stringify(payload), 'utf8')
  await rename(temp, command)
}

export async function closePins(dir) {
  const command = join(dir, 'pin.json')
  const temp = `${command}.${Date.now()}.close.tmp`
  await writeFile(temp, JSON.stringify({ action: 'closeAll', at: Date.now() }), 'utf8')
  await rename(temp, command)
}
