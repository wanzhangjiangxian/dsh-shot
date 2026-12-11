window.__ModuleLoader__.load({
  id: 'dsh-shot',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'dsh-shot'
    const API_BASE = 'dsh-shot/api/'
    const TOOLS = ['rect', 'arrow', 'line', 'pen', 'text', 'mosaic', 'crop']
    /** Bare-key switches, so the tool bar is never the only way to change tools. */
    const TOOL_KEYS = {
      r: 'rect', a: 'arrow', l: 'line', p: 'pen', t: 'text', m: 'mosaic', c: 'crop',
      1: 'rect', 2: 'arrow', 3: 'line', 4: 'pen', 5: 'text', 6: 'mosaic', 7: 'crop',
    }
    const COLORS = ['#ff3b30', '#ff9f0a', '#ffd60a', '#34c759', '#0a84ff', '#ffffff', '#111111']
    const WIDTHS = [2, 4, 7]
    /** Shown in the editor so a stale bundle is obvious at a glance. */
    const CLIENT_VERSION = '1.5.1'
    /** macOS and Windows disagree on both the modifiers and their glyphs. */
    const IS_MAC = /Mac/i.test(String(navigator.platform || navigator.userAgent))
    const DEFAULT_HOTKEY = IS_MAC ? 'Control+Option+S' : 'Control+Alt+S'
    const ICON_CAMERA = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.2a2 2 0 0 0 1.7-.95l.6-1A1.5 1.5 0 0 1 10.3 3h3.4a1.5 1.5 0 0 1 1.3.75l.6 1A2 2 0 0 0 17.3 6h1.2A2.5 2.5 0 0 1 21 8.5v8A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/><circle cx="12" cy="12.2" r="3.4"/></svg>'

    const DICT = {
      zh: {
        entryTitle: '截图（区域 / 窗口 / 全屏）',
        capture: '截图',
        close: '关闭（Esc）',
        region: '区域截图',
        regionHint: '拖选屏幕上一块区域',
        window: '窗口截图',
        windowHint: '点一下要截的窗口',
        screen: '全屏截图',
        screenHint: '截取整个屏幕',
        autoSave: '截图会自动保存到',
        escClose: '按 Esc 关闭',
        hotkeyOn: '全局快捷键',
        hotkeyOff: '全局快捷键未生效（在本窗口内按同一组合仍可截图，或用相机按钮）',
        autoEdit: '截完立刻打开编辑台（关着则只复制到剪贴板，不抢焦点）',
        history: '历史记录',
        tabCapture: '截图',
        tabHistory: '历史',
        loading: '读取中…',
        noHistory: '还没有截图记录',
        historyFailed: '读不到历史截图',
        canceled: '已取消截图',
        failed: '截图失败',
        readFailed: '读取截图失败',
        imageFailed: '图片解码失败',
        exportFailed: '无法导出图片',
        back: '‹ 返回',
        retake: '重截',
        undo: '撤销',
        save: '保存',
        copy: '复制',
        pin: '贴图',
        pinDone: '已贴到屏幕上（⌘ 滚轮缩放，Esc 关闭）',
        pinFailed: '贴图失败',
        edit: '编辑',
        reveal: '访达',
        del: '删除',
        delConfirm: '删除这张截图？',
        deleted: '已删除',
        rect: '矩形',
        arrow: '箭头',
        line: '直线',
        pen: '画笔',
        text: '文字',
        mosaic: '马赛克',
        crop: '裁剪',
        copied: '已复制到剪贴板，回输入框按 ⌘V 粘贴给 AI',
        saved: '已保存到',
        saveFailed: '保存失败',
        copyFailed: '复制失败',
        pixels: '像素',
        hint: '每个工具都能连续画：画完抬手，接着拖就是新的一笔 · ⌘Z 撤销 · ⌘C 复制 · ⌘S 保存 · Esc 关闭',
      },
      en: {
        entryTitle: 'Screenshot (region / window / full screen)',
        capture: 'Screenshot',
        close: 'Close (Esc)',
        region: 'Region',
        regionHint: 'Drag over an area of the screen',
        window: 'Window',
        windowHint: 'Click the window to capture',
        screen: 'Full screen',
        screenHint: 'Capture the whole display',
        autoSave: 'Captures are saved to',
        escClose: 'Press Esc to close',
        hotkeyOn: 'Global hotkey',
        hotkeyOff: 'Global hotkey unavailable (the same keys still work inside this window, or use the camera button)',
        autoEdit: 'Open the editor right after a hotkey shot (off: just copy to the clipboard)',
        history: 'History',
        tabCapture: 'Capture',
        tabHistory: 'History',
        loading: 'Loading…',
        noHistory: 'No captures yet',
        historyFailed: 'Could not read capture history',
        canceled: 'Capture canceled',
        failed: 'Capture failed',
        readFailed: 'Could not read the capture',
        imageFailed: 'Could not decode the image',
        exportFailed: 'Could not export the image',
        back: '‹ Back',
        retake: 'Retake',
        undo: 'Undo',
        save: 'Save',
        copy: 'Copy',
        pin: 'Pin',
        pinDone: 'Pinned on screen (⌘ + scroll to zoom, Esc to close)',
        pinFailed: 'Pin failed',
        edit: 'Edit',
        reveal: 'Finder',
        del: 'Delete',
        delConfirm: 'Delete this capture?',
        deleted: 'Deleted',
        rect: 'Rectangle',
        arrow: 'Arrow',
        line: 'Line',
        pen: 'Pen',
        text: 'Text',
        mosaic: 'Mosaic',
        crop: 'Crop',
        copied: 'Copied. Press ⌘V in the composer to send it to the AI',
        saved: 'Saved to',
        saveFailed: 'Save failed',
        copyFailed: 'Copy failed',
        pixels: 'px',
        hint: 'Every tool draws repeatedly: release, then drag again for the next one · ⌘Z undo · ⌘C copy · ⌘S save · Esc close',
      },
    }

    const CSS = `
.dshot-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:currentColor;opacity:.62;cursor:pointer;transition:background .15s ease,opacity .15s ease}
.dshot-btn:hover{opacity:1;background:color-mix(in srgb,currentColor 12%,transparent)}
.dshot-btn:active{transform:scale(.94)}
.dshot-root{position:fixed;inset:0;z-index:2147483647;pointer-events:auto;display:flex;flex-direction:column;background:rgba(8,10,14,.82);backdrop-filter:blur(14px) saturate(1.1);-webkit-backdrop-filter:blur(14px) saturate(1.1);color:#e9ecf2;font:13px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Helvetica Neue",Arial,sans-serif;animation:dshot-fade .16s ease}
@keyframes dshot-fade{from{opacity:0}to{opacity:1}}
.dshot-panel{margin:auto;width:min(720px,94vw);max-height:88vh;overflow:auto;background:#15181f;border:1px solid rgba(255,255,255,.08);border-radius:18px;box-shadow:0 30px 90px rgba(0,0,0,.55);padding:22px}
.dshot-panel-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
.dshot-panel-head h2{margin:0;font-size:17px;font-weight:650;letter-spacing:.2px}
.dshot-x{width:30px;height:30px;border-radius:9px;border:0;background:rgba(255,255,255,.06);color:#c9ceda;font-size:15px;cursor:pointer;flex:none}
.dshot-x:hover{background:rgba(255,255,255,.12);color:#fff}
.dshot-tabs{display:flex;gap:4px;margin-bottom:14px;background:rgba(255,255,255,.04);padding:3px;border-radius:10px;width:max-content}
.dshot-tab{height:26px;padding:0 15px;border-radius:8px;border:0;background:transparent;color:#9aa1b0;font-size:12.5px;cursor:pointer}
.dshot-tab:hover{color:#e9ecf2}
.dshot-tab.is-active{background:rgba(255,255,255,.1);color:#fff}
.dshot-modes{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.dshot-mode{display:flex;flex-direction:column;gap:6px;align-items:flex-start;padding:14px 14px 12px;border-radius:13px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);color:#e9ecf2;cursor:pointer;text-align:left;transition:border-color .15s ease,background .15s ease,transform .15s ease}
.dshot-mode:hover{border-color:#3b82f6;background:rgba(59,130,246,.12);transform:translateY(-1px)}
.dshot-mode strong{font-size:14px;font-weight:650}
.dshot-mode small{color:#8d94a3;font-size:12px}
.dshot-tip{margin:14px 0 4px;color:#8d94a3;font-size:12px;display:flex;gap:14px;flex-wrap:wrap}
.dshot-autoedit{display:flex;align-items:center;gap:7px;margin-top:10px;font-size:11.5px;color:#8b93a1;cursor:pointer;user-select:none;line-height:1.4}
.dshot-autoedit input{accent-color:#3b82f6;width:14px;height:14px;cursor:pointer;flex:none}
.dshot-tip code{background:rgba(255,255,255,.07);border-radius:5px;padding:1px 5px;color:#c9ceda;font-size:11.5px}
.dshot-tip kbd{background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.12);border-radius:5px;padding:1px 6px;color:#e9ecf2;font:inherit;font-size:11.5px}
.dshot-histlist{display:flex;flex-direction:column;gap:8px;max-height:52vh;overflow:auto;padding-right:4px}
.dshot-hist{display:flex;align-items:center;gap:10px;padding:8px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06)}
.dshot-hist:hover{border-color:rgba(59,130,246,.5);background:rgba(59,130,246,.08)}
.dshot-hist img{width:78px;height:48px;object-fit:cover;border-radius:6px;background:#000;cursor:pointer;flex:none;display:block}
.dshot-hist-meta{flex:1;min-width:0}
.dshot-hist-meta b{display:block;font-size:12.5px;font-weight:600;color:#dfe3ea;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshot-hist-meta span{font-size:11.5px;color:#7d8492;font-variant-numeric:tabular-nums}
.dshot-hist-acts{display:flex;gap:4px;flex:none}
.dshot-mini{height:24px;padding:0 9px;border-radius:7px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#cfd4de;font-size:11.5px;cursor:pointer;white-space:nowrap}
.dshot-mini:hover{background:rgba(255,255,255,.14);color:#fff}
.dshot-mini.danger:hover{background:rgba(255,80,80,.22);border-color:rgba(255,80,80,.5);color:#ffd9d9}
.dshot-thumb{position:relative;border:0;padding:0;border-radius:9px;overflow:hidden;background:#0c0e12;cursor:pointer;aspect-ratio:16/10;outline:1px solid rgba(255,255,255,.09);outline-offset:-1px}
.dshot-thumb img{width:100%;height:100%;object-fit:cover;display:block}
.dshot-thumb:hover{outline-color:#3b82f6}
.dshot-empty{color:#6f7686;font-size:12px;padding:10px 2px}
.dshot-editor{display:flex;flex-direction:column;height:100%;min-height:0;padding:10px 14px 12px;gap:8px}
.dshot-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:rgba(21,24,31,.92);border:1px solid rgba(255,255,255,.08);border-radius:13px;padding:7px 9px;box-shadow:0 8px 30px rgba(0,0,0,.35)}
.dshot-group{display:flex;align-items:center;gap:6px}
.dshot-sep{width:1px;height:20px;background:rgba(255,255,255,.12);margin:0 2px}
.dshot-tool,.dshot-act{display:inline-flex;align-items:center;gap:5px;height:32px;padding:0 13px;border-radius:8px;border:1px solid transparent;background:rgba(255,255,255,.05);color:#cfd4de;font-size:12.5px;cursor:pointer;white-space:nowrap;transition:background .12s ease,color .12s ease,border-color .12s ease}
.dshot-tool:hover,.dshot-act:hover{background:rgba(255,255,255,.13);color:#fff}
.dshot-tool:active,.dshot-act:active{transform:scale(.96)}
.dshot-tool.is-active{border-color:#3b82f6;background:rgba(59,130,246,.22);color:#fff}
.dshot-act.primary{background:#2d6cff;color:#fff}
.dshot-act.primary:hover{background:#3b7bff}
.dshot-swatch{width:18px;height:18px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0;box-shadow:inset 0 0 0 1px rgba(0,0,0,.25);flex:none}
.dshot-swatch.is-active{border-color:#fff}
.dshot-size{width:24px;height:22px;border-radius:6px;border:1px solid transparent;background:rgba(255,255,255,.05);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
.dshot-size i{display:block;width:14px;background:#cfd4de;border-radius:2px}
.dshot-size.is-active{border-color:#3b82f6;background:rgba(59,130,246,.2)}
.dshot-spacer{flex:1}
.dshot-meta{color:#8d94a3;font-size:12px;font-variant-numeric:tabular-nums}
.dshot-canvas-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden}
.dshot-canvas{max-width:100%;max-height:100%;border-radius:8px;box-shadow:0 18px 60px rgba(0,0,0,.55);touch-action:none;background:#000;cursor:crosshair}
.dshot-canvas[data-tool="text"]{cursor:text}
.dshot-canvas[data-tool="crop"]{cursor:crosshair}
.dshot-hintline{text-align:center;color:#7d8492;font-size:11.5px}
.dshot-version{margin-left:9px;color:#4a505d;font-variant-numeric:tabular-nums}
.dshot-count{margin-left:9px;color:#5cc8a1;font-variant-numeric:tabular-nums}
.dshot-text-input{position:fixed;z-index:2147483001;min-width:90px;max-width:60vw;min-height:30px;padding:4px 6px;border-radius:6px;border:1.5px solid #3b82f6;background:rgba(10,12,16,.55);resize:none;outline:none;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;line-height:1.3;overflow:hidden}
.dshot-toast-host{position:fixed;left:50%;bottom:36px;transform:translateX(-50%);z-index:2147483002;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none}
.dshot-toast{max-width:70vw;padding:9px 15px;border-radius:10px;background:#1d222b;color:#e9ecf2;border:1px solid rgba(255,255,255,.1);box-shadow:0 10px 34px rgba(0,0,0,.45);font:12.5px/1.45 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;opacity:0;transform:translateY(8px);transition:opacity .18s ease,transform .18s ease}
.dshot-toast.is-in{opacity:1;transform:translateY(0)}
.dshot-toast.is-error{background:#3a1d20;border-color:rgba(255,90,90,.4);color:#ffd9d9}
`

    let t = (key) => key

    /**
     * Hotkey shots stay out of the way by default: the image lands on the
     * clipboard and the harness does not steal focus. People who want the
     * editor every time flip this switch in the panel.
     */
    const AUTO_EDIT_KEY = 'dshot.autoEdit'
    function autoEditOn() {
      try {
        return localStorage.getItem(AUTO_EDIT_KEY) === '1'
      } catch {
        return false
      }
    }

    /**
     * Copy in the locale file is written for macOS, where ⌘ is the modifier
     * everyone knows. On Windows the same string has to say Ctrl instead, so
     * every ⌘ is rewritten once on the way out rather than duplicated per key.
     */
    function forPlatform(text) {
      return IS_MAC ? text : String(text).replace(/⌘\s?/g, 'Ctrl+')
    }

    function installStyles() {
      if (document.getElementById('dsh-shot-style')) return
      const style = document.createElement('style')
      style.id = 'dsh-shot-style'
      style.textContent = CSS
      document.head.append(style)
    }

    function el(tag, className, text) {
      const node = document.createElement(tag)
      if (className) node.className = className
      if (text !== undefined) node.textContent = text
      return node
    }

    function apiUrl(path) {
      return new URL(API_BASE + path, document.baseURI).href
    }

    function toast(text, tone) {
      let host = document.getElementById('dshot-toast-host')
      if (host === null) {
        host = el('div', 'dshot-toast-host')
        host.id = 'dshot-toast-host'
        document.body.append(host)
      }
      const node = el('div', `dshot-toast${tone === 'error' ? ' is-error' : ''}`, text)
      host.append(node)
      requestAnimationFrame(() => node.classList.add('is-in'))
      setTimeout(() => {
        node.classList.remove('is-in')
        setTimeout(() => node.remove(), 240)
      }, 4600)
    }

    function defaultName() {
      const d = new Date()
      const p = (n) => String(n).padStart(2, '0')
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}.png`
    }

    function formatBytes(bytes) {
      if (!Number.isFinite(bytes)) return ''
      if (bytes < 1024) return `${bytes} B`
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
      return `${(bytes / 1024 / 1024).toFixed(1)} MB`
    }

    function formatTime(ms) {
      if (!Number.isFinite(ms)) return ''
      const d = new Date(ms)
      const p = (n) => String(n).padStart(2, '0')
      return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
    }

    function canvasBlob(canvas) {
      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob)
          else reject(new Error(t('exportFailed')))
        }, 'image/png')
      })
    }

    function loadImage(src) {
      return new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = () => reject(new Error(t('imageFailed')))
        image.src = src
      })
    }

    async function request(path, init) {
      const response = await fetch(apiUrl(path), { cache: 'no-store', ...init })
      const type = response.headers.get('content-type') ?? ''
      if (type.includes('image/png')) {
        if (!response.ok) throw new Error(String(response.status))
        return { blob: await response.blob(), response }
      }
      const payload = await response.json().catch(() => null)
      if (!response.ok || payload?.ok === false) {
        throw new Error(payload?.error?.message ?? `${t('failed')} (${response.status})`)
      }
      return { payload, response }
    }

    /** Fetch an image by a root-absolute URL handed back by the host. */
    async function fetchBlob(url) {
      const response = await fetch(new URL(url, document.baseURI).href, { cache: 'no-store' })
      if (!response.ok) throw new Error(`${t('readFailed')} (${response.status})`)
      return response.blob()
    }

    // ---------------------------------------------------------------- shared state

    const shared = {
      open: false,
      token: 0,
      pending: null,
      status: null,
      listeners: new Set(),
    }

    function notify() {
      for (const listener of [...shared.listeners]) listener()
    }

    function setOpen(open) {
      shared.open = open
      notify()
    }

    /** Open the workbench on an already captured shot (global hotkey path). */
    function openWith(capture) {
      shared.pending = capture
      shared.token += 1
      shared.open = true
      notify()
    }

    let statusRequested = false
    function refreshStatus() {
      if (statusRequested) return
      statusRequested = true
      request('status').then(({ payload }) => {
        shared.status = payload?.value ?? null
        notify()
        applyStatusToDom()
      }).catch(() => {
        statusRequested = false
      })
    }

    /** One-line global-hotkey hint, refreshed once the host reports back. */
    function hotkeyLine() {
      const status = shared.status
      // Before the host answers, show the configured default instead of the
      // "unavailable" wording — otherwise the panel flickers an error on open.
      // macOS shows the glyphs plus the Windows-style spelling; Windows has no
      // use for the glyphs, so it gets the plain Ctrl/Alt spelling only.
      const report = (accelerator) =>
        IS_MAC
          ? `${t('hotkeyOn')} ${prettyAccelerator(accelerator)}（${keyboardNames(accelerator)}）`
          : `${t('hotkeyOn')} ${keyboardNames(accelerator)}`
      if (status === null || status === undefined) return report(DEFAULT_HOTKEY)
      if (status.hotkeyRegistered) return report(status.hotkey || DEFAULT_HOTKEY)
      return t('hotkeyOff')
    }

    function applyStatusToDom() {
      const node = document.querySelector('.dshot-hotkey-hint')
      if (node !== null) node.textContent = hotkeyLine()
    }

    /** Does a keyboard event match an Electron accelerator such as `Alt+Shift+S`? */
    function matchesAccelerator(event, accelerator) {
      const parts = String(accelerator || DEFAULT_HOTKEY).split('+').map((part) => part.trim().toLowerCase())
      const key = parts.pop() ?? ''
      const wantsShift = parts.includes('shift')
      const wantsAlt = parts.includes('alt') || parts.includes('option') || parts.includes('altgr')
      const wantsMeta = parts.includes('command') || parts.includes('cmd') || parts.includes('commandorcontrol') || parts.includes('super')
      const wantsCtrl = parts.includes('control') || parts.includes('ctrl') || parts.includes('commandorcontrol')
      if (wantsShift !== event.shiftKey) return false
      if (wantsAlt !== event.altKey) return false
      if (wantsMeta !== event.metaKey) return false
      if (wantsCtrl && !event.ctrlKey) return false
      const pressed = String(event.key || '').toLowerCase()
      return pressed === key || (key.length === 1 && pressed === key)
    }

    // ---------------------------------------------------------------- entry button

    function ShotEntry() {
      return h('button', {
        type: 'button',
        className: 'dshot-btn',
        title: t('entryTitle'),
        'aria-label': t('capture'),
        'data-dsh-shot-entry': 'true',
        onClick: (event) => {
          event.preventDefault()
          event.stopPropagation()
          setOpen(true)
        },
      }, h('span', { dangerouslySetInnerHTML: { __html: ICON_CAMERA } }))
    }

    // ---------------------------------------------------------------- overlay host

    function ShotOverlay() {
      const [snap, setSnap] = React.useState({ open: shared.open, token: shared.token })
      const hostRef = React.useRef(null)

      React.useEffect(() => {
        const listener = () => setSnap({ open: shared.open, token: shared.token })
        shared.listeners.add(listener)
        return () => shared.listeners.delete(listener)
      }, [])

      React.useEffect(() => {
        refreshStatus()
      }, [])

      // Global hotkey bridge: the host captures the screen, we pick it up here.
      React.useEffect(() => {
        let stopped = false
        let timer = null
        const poll = async () => {
          if (stopped) return
          if (document.visibilityState === 'visible') {
            try {
              const { payload } = await request('pending')
              const capture = payload?.value?.capture
              if (capture && autoEditOn()) {
                await request('activate', { method: 'POST' }).catch(() => null)
                openWith(capture)
              }
            } catch {
              // The host may be restarting; the next tick tries again.
            }
          }
          if (!stopped) timer = setTimeout(poll, 900)
        }
        timer = setTimeout(poll, 900)
        return () => {
          stopped = true
          if (timer !== null) clearTimeout(timer)
        }
      }, [])

      React.useEffect(() => {
        if (!snap.open || hostRef.current === null) return undefined
        const workbench = createWorkbench(hostRef.current, {
          close: () => setOpen(false),
          initial: shared.pending,
        })
        shared.pending = null
        return () => workbench.destroy()
      }, [snap.open, snap.token])

      if (!snap.open) return null
      return h('div', { ref: hostRef, className: 'dshot-root' })
    }

    // ---------------------------------------------------------------- workbench

    function createWorkbench(root, options) {
      // The host slot lives inside a stacking context that the app's floating
      // pet overlay (fixed, z-index 2147483000) wins against — it sat on top of
      // 贴图/保存/复制 and ate their clicks. Re-parenting the same node to
      // <body> puts the dialog in the root stacking context, above that overlay.
      if (root.parentElement !== document.body) document.body.append(root)
      root.className = 'dshot-root'
      root.setAttribute('role', 'dialog')
      root.setAttribute('aria-modal', 'true')
      root.setAttribute('aria-label', t('capture'))

      const cleanups = []
      const editor = {
        image: null,
        canvas: null,
        ctx: null,
        base: document.createElement('canvas'),
        baseCtx: null,
        shapes: [],
        history: [],
        tool: 'rect',
        color: COLORS[0],
        width: WIDTHS[1],
        drawing: null,
        pointerId: null,
        textNode: null,
      }
      editor.baseCtx = editor.base.getContext('2d')

      let view = 'idle'
      let tab = 'capture'
      let busy = false
      let currentMode = 'region'
      let lastMeta = { name: '', path: '' }

      function onKeyDown(event) {
        if (event.key === 'Escape') {
          if (editor.textNode) return
          // Esc first cancels the stroke in flight, then closes. Cancelling a
          // half-drawn shape is what people expect from a drawing surface.
          if (editor.drawing) {
            event.preventDefault()
            event.stopPropagation()
            editor.drawing = null
            editor.pointerId = null
            paint()
            return
          }
          event.preventDefault()
          event.stopPropagation()
          options.close()
          return
        }
        const plain = !event.metaKey && !event.ctrlKey && !event.altKey
        if (plain && view === 'editor' && !editor.textNode) {
          const tool = TOOL_KEYS[String(event.key).toLowerCase()]
          if (tool) {
            event.preventDefault()
            setTool(tool)
            return
          }
        }
        if (!(event.metaKey || event.ctrlKey)) return
        const key = String(event.key).toLowerCase()
        if (key === 'z') {
          event.preventDefault()
          undo()
        } else if (key === 'c' && view === 'editor') {
          event.preventDefault()
          void copy()
        } else if (key === 's' && view === 'editor') {
          event.preventDefault()
          void save()
        }
      }
      document.addEventListener('keydown', onKeyDown, true)
      cleanups.push(() => document.removeEventListener('keydown', onKeyDown, true))
      cleanups.push(() => {
        if (editor.textNode) editor.textNode.remove()
      })

      // ---- idle view -------------------------------------------------------

      function showIdle(nextTab) {
        view = 'idle'
        tab = nextTab ?? tab
        editor.image = null
        editor.shapes = []
        editor.history = []
        editor.drawing = null
        editor.textNode = null

        const panel = el('div', 'dshot-panel')
        const head = el('div', 'dshot-panel-head')
        head.append(el('h2', undefined, t('capture')))
        const closeButton = el('button', 'dshot-x', '✕')
        closeButton.title = t('close')
        closeButton.onclick = () => options.close()
        head.append(closeButton)
        panel.append(head)

        const tabs = el('div', 'dshot-tabs')
        for (const entry of [{ id: 'capture', label: 'tabCapture' }, { id: 'history', label: 'tabHistory' }]) {
          const button = el('button', `dshot-tab${tab === entry.id ? ' is-active' : ''}`, t(entry.label))
          button.type = 'button'
          button.dataset.tab = entry.id
          button.onclick = () => showIdle(entry.id)
          tabs.append(button)
        }
        panel.append(tabs)

        if (tab === 'history') {
          const section = el('div')
          const list = el('div', 'dshot-histlist')
          list.append(el('div', 'dshot-empty', t('loading')))
          section.append(list)
          panel.append(section)
          void loadHistory(list, true)
        } else {
          const modes = el('div', 'dshot-modes')
          const modeList = [
            { id: 'region', title: 'region', hint: 'regionHint' },
            { id: 'screen', title: 'screen', hint: 'screenHint' },
            { id: 'window', title: 'window', hint: 'windowHint' },
          ]
          for (const mode of modeList) {
            const button = el('button', 'dshot-mode')
            button.type = 'button'
            button.dataset.mode = mode.id
            button.append(el('strong', undefined, t(mode.title)), el('small', undefined, t(mode.hint)))
            button.onclick = () => void startCapture(mode.id)
            modes.append(button)
          }
          panel.append(modes)

          const tip = el('div', 'dshot-tip')
          const saveHint = el('span')
          saveHint.append(document.createTextNode(`${t('autoSave')} `))
          saveHint.append(
            el('code', undefined, shared.status?.dir || (IS_MAC ? '~/Pictures/DSH 截图' : 'Pictures\\DSH 截图')),
          )
          tip.append(saveHint)
          tip.append(el('span', 'dshot-hotkey-hint', hotkeyLine()))
          panel.append(tip)

          const autoRow = el('label', 'dshot-autoedit')
          const autoBox = document.createElement('input')
          autoBox.type = 'checkbox'
          autoBox.checked = autoEditOn()
          autoBox.onchange = () => {
            try {
              localStorage.setItem(AUTO_EDIT_KEY, autoBox.checked ? '1' : '0')
            } catch {
              // Private mode: the preference simply does not stick.
            }
          }
          autoRow.append(autoBox, el('span', undefined, t('autoEdit')))
          panel.append(autoRow)

          const recent = el('div', 'dshot-histories')
          const recentHead = el('h3', undefined, t('history'))
          recentHead.style.cssText = 'margin:16px 0 10px;font-size:12px;font-weight:600;color:#9aa1b0;letter-spacing:.4px'
          recent.append(recentHead)
          const thumbs = el('div', 'dshot-thumbs')
          thumbs.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:9px;min-height:40px'
          thumbs.append(el('div', 'dshot-empty', t('loading')))
          recent.append(thumbs)
          panel.append(recent)
          void loadHistory(thumbs, false)
        }

        root.replaceChildren(panel)
        root.style.opacity = busy ? '0.6' : ''
      }

      async function loadHistory(container, full) {
        try {
          const { payload } = await request(`history?limit=${full ? 200 : 12}`)
          const items = payload?.value?.items ?? []
          container.replaceChildren()
          if (items.length === 0) {
            container.append(el('div', 'dshot-empty', t('noHistory')))
            return
          }
          for (const item of items) {
            container.append(full ? historyRow(item, container, true) : historyThumb(item))
          }
        } catch {
          container.replaceChildren(el('div', 'dshot-empty', t('historyFailed')))
        }
      }

      function historyThumb(item) {
        const thumb = el('button', 'dshot-thumb')
        thumb.type = 'button'
        thumb.title = item.name
        thumb.dataset.name = item.name
        const img = document.createElement('img')
        img.src = item.url
        img.alt = item.name
        img.loading = 'lazy'
        thumb.append(img)
        thumb.onclick = () => void openExisting(item)
        return thumb
      }

      function historyRow(item, container, full) {
        const row = el('div', 'dshot-hist')
        row.dataset.name = item.name
        const img = document.createElement('img')
        img.src = item.url
        img.alt = item.name
        img.loading = 'lazy'
        img.onclick = () => void openExisting(item)
        row.append(img)

        const meta = el('div', 'dshot-hist-meta')
        meta.append(el('b', undefined, item.name))
        meta.append(el('span', undefined, `${formatTime(item.mtime)} · ${formatBytes(item.size)}`))
        row.append(meta)

        const acts = el('div', 'dshot-hist-acts')
        const act = (label, className, run) => {
          const button = el('button', `dshot-mini${className ? ` ${className}` : ''}`, label)
          button.type = 'button'
          button.onclick = () => { void run() }
          acts.append(button)
          return button
        }
        act(t('edit'), '', () => openExisting(item))
        act(t('copy'), '', () => copySaved(item))
        act(t('pin'), '', () => pinSaved(item))
        act(t('reveal'), '', () => revealSaved(item))
        act(t('del'), 'danger', () => removeSaved(item, container))
        row.append(acts)
        return row
      }

      async function copySaved(item) {
        try {
          const blob = await fetchBlob(item.url)
          const response = await fetch(apiUrl('copy'), {
            method: 'POST',
            headers: { 'content-type': 'image/png' },
            body: blob,
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || payload?.ok === false) throw new Error(payload?.error?.message ?? t('copyFailed'))
          toast(t('copied'))
        } catch (error) {
          toast(error?.message ?? t('copyFailed'), 'error')
        }
      }

      async function pinSaved(item) {
        try {
          const blob = await fetchBlob(item.url)
          await request(`pin?name=${encodeURIComponent(item.name)}`, {
            method: 'POST',
            headers: { 'content-type': 'image/png' },
            body: blob,
          })
          toast(t('pinDone'))
        } catch (error) {
          toast(error?.message ?? t('pinFailed'), 'error')
        }
      }

      async function revealSaved(item) {
        try {
          await request(`reveal?name=${encodeURIComponent(item.name)}`, { method: 'POST' })
        } catch (error) {
          toast(error?.message ?? t('failed'), 'error')
        }
      }

      async function removeSaved(item, container) {
        if (!window.confirm(t('delConfirm'))) return
        try {
          await request(`file/${encodeURIComponent(item.name)}`, { method: 'DELETE' })
          toast(t('deleted'))
          const row = container.querySelector(`[data-name="${CSS_escape(item.name)}"]`)
          if (row) row.remove()
          if (container.childElementCount === 0) container.append(el('div', 'dshot-empty', t('noHistory')))
        } catch (error) {
          toast(error?.message ?? t('failed'), 'error')
        }
      }

      async function openExisting(item) {
        if (busy) return
        busy = true
        try {
          const blob = await fetchBlob(item.url)
          const image = await loadImage(URL.createObjectURL(blob))
          lastMeta = { name: item.name, path: '' }
          buildEditor(image)
        } catch (error) {
          toast(error?.message ?? t('readFailed'), 'error')
        } finally {
          busy = false
        }
      }

      // ---- capture ---------------------------------------------------------

      async function startCapture(mode) {
        if (busy) return
        busy = true
        currentMode = mode
        const previous = root.style.display
        root.style.display = 'none'
        try {
          await new Promise((resolve) => setTimeout(resolve, 180))
          const { blob, response } = await request('capture', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ mode }),
          })
          if (blob === undefined) {
            toast(t('canceled'))
            showIdle()
            return
          }
          const name = decodeURIComponent(response.headers.get('x-dsh-shot-name') ?? '')
          const path = decodeURIComponent(response.headers.get('x-dsh-shot-path') ?? '')
          lastMeta = { name, path }
          const image = await loadImage(URL.createObjectURL(blob))
          buildEditor(image)
        } catch (error) {
          toast(error?.message ?? t('failed'), 'error')
          showIdle()
        } finally {
          busy = false
          root.style.display = previous || ''
        }
      }

      /** Adopt a capture already produced by the host (global hotkey). */
      async function openCapture(capture) {
        busy = true
        try {
          const response = await fetch(new URL(capture.url, document.baseURI).href, { cache: 'no-store' })
          if (!response.ok) throw new Error(t('readFailed'))
          const blob = await response.blob()
          lastMeta = { name: capture.name, path: capture.path ?? '' }
          const image = await loadImage(URL.createObjectURL(blob))
          buildEditor(image)
        } catch (error) {
          toast(error?.message ?? t('readFailed'), 'error')
          showIdle()
        } finally {
          busy = false
        }
      }

      // ---- editor ----------------------------------------------------------

      function buildEditor(image) {
        view = 'editor'
        editor.image = image
        editor.shapes = []
        editor.history = []
        editor.drawing = null
        editor.textNode = null
        editor.tool = 'rect'
        editor.color = COLORS[0]
        editor.width = WIDTHS[1]

        const wrap = el('div', 'dshot-editor')
        const toolbar = el('div', 'dshot-toolbar')

        const back = el('button', 'dshot-act', t('back'))
        back.type = 'button'
        back.onclick = () => showIdle('capture')
        toolbar.append(back)

        const retake = el('button', 'dshot-act', t('retake'))
        retake.type = 'button'
        retake.onclick = () => void startCapture(currentMode)
        toolbar.append(retake)
        toolbar.append(el('div', 'dshot-sep'))

        const toolGroup = el('div', 'dshot-group')
        for (const tool of TOOLS) {
          const button = el('button', 'dshot-tool', t(tool))
          button.type = 'button'
          button.dataset.tool = tool
          const key = Object.keys(TOOL_KEYS).find((entry) => TOOL_KEYS[entry] === tool && entry.length === 1)
          button.title = key ? `${t(tool)}（快捷键 ${key.toUpperCase()}）` : t(tool)
          button.onclick = () => setTool(tool)
          toolGroup.append(button)
        }
        toolbar.append(toolGroup)
        toolbar.append(el('div', 'dshot-sep'))

        const colorGroup = el('div', 'dshot-group')
        for (const color of COLORS) {
          const swatch = el('button', 'dshot-swatch')
          swatch.type = 'button'
          swatch.dataset.color = color
          swatch.style.background = color
          swatch.title = color
          swatch.onclick = () => {
            editor.color = color
            for (const node of colorGroup.children) node.classList.toggle('is-active', node === swatch)
          }
          colorGroup.append(swatch)
        }
        toolbar.append(colorGroup)

        const sizeGroup = el('div', 'dshot-group')
        for (const width of WIDTHS) {
          const button = el('button', 'dshot-size')
          button.type = 'button'
          button.dataset.width = String(width)
          button.title = `${width} ${t('pixels')}`
          const bar = document.createElement('i')
          bar.style.height = `${Math.max(2, width)}px`
          button.append(bar)
          button.onclick = () => {
            editor.width = width
            for (const node of sizeGroup.children) node.classList.toggle('is-active', node === button)
          }
          sizeGroup.append(button)
        }
        toolbar.append(sizeGroup)

        toolbar.append(el('div', 'dshot-spacer'))
        const meta = el('span', 'dshot-meta', `${image.naturalWidth} × ${image.naturalHeight}`)
        toolbar.append(meta)

        const undoButton = el('button', 'dshot-act', t('undo'))
        undoButton.type = 'button'
        undoButton.onclick = () => undo()
        toolbar.append(undoButton)

        const pinButton = el('button', 'dshot-act', t('pin'))
        pinButton.type = 'button'
        pinButton.onclick = () => void pin()
        toolbar.append(pinButton)

        const saveButton = el('button', 'dshot-act', t('save'))
        saveButton.type = 'button'
        saveButton.onclick = () => void save()
        toolbar.append(saveButton)

        const copyButton = el('button', 'dshot-act primary', t('copy'))
        copyButton.type = 'button'
        copyButton.onclick = () => void copy()
        toolbar.append(copyButton)

        const closeButton = el('button', 'dshot-x', '✕')
        closeButton.title = t('close')
        closeButton.onclick = () => options.close()
        toolbar.append(closeButton)

        wrap.append(toolbar)

        const stage = el('div', 'dshot-canvas-stage')
        const canvas = document.createElement('canvas')
        canvas.className = 'dshot-canvas'
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        stage.append(canvas)
        wrap.append(stage)
        const hintLine = el('div', 'dshot-hintline')
        hintLine.append(document.createTextNode(t('hint')))
        const countEl = el('span', 'dshot-count')
        countEl.title = '已完成的标注笔数：这个数字每画一笔就加一'
        hintLine.append(countEl)
        const version = el('span', 'dshot-version', `v${CLIENT_VERSION}`)
        version.title = `界面 v${CLIENT_VERSION}；宿主模块 v${shared.status?.version ?? '未上报'}（两者不一致说明宿主代码还没重新加载）`
        hintLine.append(version)
        wrap.append(hintLine)
        root.replaceChildren(wrap)
        editor.canvas = canvas
        editor.ctx = canvas.getContext('2d')
        editor.countEl = countEl
        editor.countShown = -1
        bindCanvas(canvas)
        setTool(editor.tool)
        for (const node of colorGroup.children) node.classList.toggle('is-active', node.dataset.color === COLORS[0])
        for (const node of sizeGroup.children) node.classList.toggle('is-active', node.dataset.width === String(WIDTHS[1]))
        repaintBase()
        paint()
        if (/[?&]dshot_selftest/.test(location.search)) setTimeout(() => runSelfTest(), 900)
      }

      /**
       * Diagnostic only, triggered by `?dshot_selftest=1`. It answers the two
       * questions the eye cannot: is the toolbar button itself the element that
       * receives a click at its centre, and does a second pen stroke keep the
       * first one in the committed picture.
       */
      function runSelfTest() {
        const canvas = editor.canvas
        if (!canvas) return
        const blocked = []
        for (const node of root.querySelectorAll('.dshot-tool, .dshot-act')) {
          const box = node.getBoundingClientRect()
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
          if (hit !== node && !node.contains(hit)) {
            const style = hit ? getComputedStyle(hit) : null
            blocked.push(`${node.dataset.tool || node.textContent.trim()}:${hit ? `${hit.className || hit.tagName}(z=${style.zIndex},pos=${style.position},pe=${style.pointerEvents})` : 'null'}`)
          }
        }
        console.log('[selftest] blocked buttons', blocked.length ? blocked.join(' | ') : 'none')
        if (blocked.length) {
          const first = document.elementFromPoint(window.innerWidth - 120, 32)
          const chain = []
          let node = first
          for (let depth = 0; node && depth < 6; depth += 1) {
            const style = getComputedStyle(node)
            chain.push(`${node.tagName.toLowerCase()}.${String(node.className).slice(0, 28)}(pos=${style.position},z=${style.zIndex},rect=${Math.round(node.getBoundingClientRect().width)}x${Math.round(node.getBoundingClientRect().height)})`)
            node = node.parentElement
          }
          console.log('[selftest] overlay chain', chain.join(' < '))
        }
        const selfStyle = getComputedStyle(root)
        const parent = root.parentElement
        const parentStyle = parent ? getComputedStyle(parent) : null
        console.log('[selftest] root style', `z=${selfStyle.zIndex}`, 'parent=', parent ? `${parent.tagName}.${parent.className}(transform=${parentStyle.transform !== 'none'},filter=${parentStyle.filter !== 'none'},z=${parentStyle.zIndex})` : 'none')
        const rect = canvas.getBoundingClientRect()
        console.log('[selftest] canvas css', `${Math.round(rect.width)}x${Math.round(rect.height)} at ${Math.round(rect.left)},${Math.round(rect.top)}`, 'bitmap', canvas.width, canvas.height)
        const at = (fx, fy) => ({ clientX: rect.left + rect.width * fx, clientY: rect.top + rect.height * fy })
        const fire = (target, type, point, buttons) => target.dispatchEvent(new PointerEvent(type, { ...point, pointerId: 41, buttons, bubbles: true, cancelable: true, isPrimary: true }))
        const stroke = (from, to) => {
          setTool('pen')
          fire(canvas, 'pointerdown', at(from[0], from[1]), 1)
          for (let step = 1; step <= 8; step += 1) {
            fire(window, 'pointermove', at(from[0] + ((to[0] - from[0]) * step) / 8, from[1] + ((to[1] - from[1]) * step) / 8), 1)
          }
          fire(window, 'pointerup', at(to[0], to[1]), 0)
        }
        const brightness = (target, fx, fy) => {
          const cx = Math.round(canvas.width * fx)
          const cy = Math.round(canvas.height * fy)
          const half = 7
          const x = Math.max(0, cx - half)
          const y = Math.max(0, cy - half)
          const w = Math.min(half * 2, canvas.width - x)
          const h = Math.min(half * 2, canvas.height - y)
          if (w <= 0 || h <= 0) return -1
          const data = target.getContext('2d').getImageData(x, y, w, h).data
          let sum = 0
          for (let i = 0; i < data.length; i += 4) sum += (data[i] + data[i + 1] + data[i + 2]) / 3
          return Math.round(sum / (data.length / 4))
        }
        stroke([0.2, 0.3], [0.34, 0.4])
        console.log('[selftest] after1', 'shapes=', editor.shapes.length, 'base1=', brightness(editor.base, 0.34, 0.4), 'canvas1=', brightness(canvas, 0.34, 0.4))
        stroke([0.55, 0.62], [0.7, 0.5])
        console.log('[selftest] after2', 'shapes=', editor.shapes.length, 'base1=', brightness(editor.base, 0.34, 0.4), 'base2=', brightness(editor.base, 0.7, 0.5), 'canvas1=', brightness(canvas, 0.34, 0.4), 'canvas2=', brightness(canvas, 0.7, 0.5), 'count=', editor.countEl && editor.countEl.textContent)
      }

      function setTool(tool) {
        // A half-drawn stroke must never survive a tool change: it would keep
        // chasing the cursor under the new tool's name.
        if (editor.drawing) {
          const shape = editor.drawing
          editor.drawing = null
          editor.pointerId = null
          void finishShape(shape).catch((error) => console.error('[dsh-shot] finishShape failed', error))
        }
        // Same for a text box that has not been committed yet.
        if (tool !== 'text') commitOpenText()
        editor.tool = tool
        if (editor.canvas) editor.canvas.dataset.tool = tool
        for (const node of root.querySelectorAll('.dshot-tool')) {
          const active = node.dataset.tool === tool
          node.classList.toggle('is-active', active)
          node.setAttribute('aria-pressed', active ? 'true' : 'false')
        }
      }

      /**
       * The committed picture (image + every finished shape) lives in an
       * offscreen canvas, so a drag only has to blit it once per frame and draw
       * the one live shape on top. Redrawing the 1920×1080 source on every
       * pointermove was what made the tools feel sluggish.
       */
      function repaintBase() {
        const { canvas, image, base, baseCtx } = editor
        if (!canvas || !image || !baseCtx) return
        if (base.width !== canvas.width || base.height !== canvas.height) {
          base.width = canvas.width
          base.height = canvas.height
        }
        baseCtx.clearRect(0, 0, base.width, base.height)
        baseCtx.drawImage(image, 0, 0)
        for (const shape of editor.shapes) drawShape(baseCtx, shape)
      }

      /**
       * Fold one finished shape straight into the base. Replaying every shape
       * on each commit is O(n²) over a session and is the second reason a busy
       * canvas got laggy after a dozen annotations.
       */
      function commitToBase(shape) {
        const { canvas, base, baseCtx } = editor
        if (!canvas || !baseCtx) return
        if (base.width !== canvas.width || base.height !== canvas.height) {
          // Resizing the offscreen buffer wipes it, so a bare drawShape() here
          // would silently drop every earlier annotation. Rebuild instead —
          // repaintBase() replays the source image plus all committed shapes,
          // the one being committed included.
          repaintBase()
          return
        }
        drawShape(baseCtx, shape)
      }

      function paint() {
        const { ctx, canvas, base } = editor
        if (!ctx || !canvas || !base || !base.width || !base.height) return
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(base, 0, 0)
        if (editor.drawing) drawShape(ctx, editor.drawing)
        syncShapeCount()
      }

      /**
       * Keep the "共 N 笔" readout in step with the committed shapes. Going
       * through paint() means undo, crop and reload all update it for free.
       */
      function syncShapeCount() {
        const { countEl } = editor
        if (!countEl) return
        const total = editor.shapes.length
        if (editor.countShown === total) return
        editor.countShown = total
        countEl.textContent = `· 共 ${total} 笔`
      }

      function render() {
        repaintBase()
        paint()
      }

      function drawShape(ctx, shape) {
        ctx.save()
        ctx.lineWidth = shape.width
        ctx.strokeStyle = shape.color
        ctx.fillStyle = shape.color
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        switch (shape.kind) {
          case 'rect': {
            const rect = normalizeRect(shape)
            ctx.strokeRect(rect.x, rect.y, rect.w, rect.h)
            break
          }
          case 'crop': {
            const rect = normalizeRect(shape)
            ctx.save()
            ctx.strokeStyle = 'rgba(255,255,255,.95)'
            ctx.lineWidth = Math.max(1.5, shape.width / 2)
            ctx.setLineDash([8, 6])
            ctx.strokeRect(rect.x, rect.y, rect.w, rect.h)
            ctx.restore()
            break
          }
          case 'arrow': {
            const start = shape.start
            const end = shape.end
            ctx.beginPath()
            ctx.moveTo(start.x, start.y)
            ctx.lineTo(end.x, end.y)
            ctx.stroke()
            const angle = Math.atan2(end.y - start.y, end.x - start.x)
            const head = Math.max(12, shape.width * 4)
            ctx.beginPath()
            ctx.moveTo(end.x, end.y)
            ctx.lineTo(end.x - head * Math.cos(angle - Math.PI / 7), end.y - head * Math.sin(angle - Math.PI / 7))
            ctx.moveTo(end.x, end.y)
            ctx.lineTo(end.x - head * Math.cos(angle + Math.PI / 7), end.y - head * Math.sin(angle + Math.PI / 7))
            ctx.stroke()
            break
          }
          case 'line': {
            ctx.beginPath()
            ctx.moveTo(shape.start.x, shape.start.y)
            ctx.lineTo(shape.end.x, shape.end.y)
            ctx.stroke()
            break
          }
          case 'pen': {
            if (shape.points.length < 2) break
            ctx.beginPath()
            ctx.moveTo(shape.points[0].x, shape.points[0].y)
            for (let index = 1; index < shape.points.length; index++) {
              ctx.lineTo(shape.points[index].x, shape.points[index].y)
            }
            ctx.stroke()
            break
          }
          case 'text': {
            ctx.font = `600 ${shape.size}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`
            ctx.textBaseline = 'top'
            ctx.shadowColor = 'rgba(0,0,0,.55)'
            ctx.shadowBlur = 4
            const lines = String(shape.text).split('\n')
            lines.forEach((line, index) => {
              ctx.fillText(line, shape.x, shape.y + index * shape.size * 1.3)
            })
            break
          }
          case 'mosaic': {
            if (!shape.mosaic) {
              const rect = normalizeRect(shape)
              ctx.save()
              ctx.setLineDash([6, 5])
              ctx.strokeStyle = 'rgba(255,255,255,.8)'
              ctx.lineWidth = 1.5
              ctx.strokeRect(rect.x, rect.y, rect.w, rect.h)
              ctx.restore()
              break
            }
            const { rect, patch } = shape.mosaic
            ctx.imageSmoothingEnabled = false
            ctx.drawImage(patch, 0, 0, patch.width, patch.height, rect.x, rect.y, rect.w, rect.h)
            ctx.imageSmoothingEnabled = true
            break
          }
          default:
            break
        }
        ctx.restore()
      }

      function normalizeRect(shape) {
        // A pen stroke carries `points`, not `start`/`end`. Reading them used to
        // throw inside finishShape(), which aborted the commit and is exactly
        // why every pen stroke vanished the moment the next one began.
        if (!shape.start || !shape.end) return { x: 0, y: 0, w: 0, h: 0 }
        const x = Math.min(shape.start.x, shape.end.x)
        const y = Math.min(shape.start.y, shape.end.y)
        return { x, y, w: Math.abs(shape.end.x - shape.start.x), h: Math.abs(shape.end.y - shape.start.y) }
      }

      function pointerPosition(event) {
        const rect = editor.canvas.getBoundingClientRect()
        return {
          x: (event.clientX - rect.left) * (editor.canvas.width / rect.width),
          y: (event.clientY - rect.top) * (editor.canvas.height / rect.height),
        }
      }

      /**
       * Pointer plumbing. Three rules learned the hard way:
       *
       * 1. A stroke that ends outside the canvas (or over the toolbar) still has
       *    to finish, so move/up are listened for on the window.
       * 2. `pointerup` can be swallowed entirely — the pointer left the window,
       *    the window lost focus, capture went to another element. If nothing
       *    resets `editor.drawing`, the next press overwrites it and the user
       *    sees "I can only ever draw one shape". Every move therefore checks
       *    `event.buttons`; if the button is already up, the stroke is closed
       *    on the spot.
       * 3. Repainting is coalesced into one frame: pointermove fires far faster
       *    than the screen refreshes, and painting on every event is what made
       *    dragging feel sticky.
       */
      function bindCanvas(canvas) {
        let frame = 0
        const schedule = () => {
          if (frame) return
          frame = requestAnimationFrame(() => {
            frame = 0
            paint()
          })
        }

        const closeStroke = (event) => {
          const shape = editor.drawing
          if (!shape) return
          editor.drawing = null
          editor.pointerId = null
          if (event) {
            try {
              updateShape(shape, pointerPosition(event))
            } catch {
              // A stale canvas (closed mid-drag) just means no final point.
            }
            try {
              canvas.releasePointerCapture(event.pointerId)
            } catch {
              // Not captured (or already released).
            }
          }
          void finishShape(shape).catch((error) => console.error('[dsh-shot] finishShape failed', error))
        }

        const onDown = (event) => {
          if (event.button !== 0) return
          // Never start a new shape on top of an unfinished one.
          if (editor.drawing) closeStroke(null)
          event.preventDefault()
          const point = pointerPosition(event)
          if (editor.tool === 'text') {
            startText(point)
            return
          }
          try {
            canvas.setPointerCapture(event.pointerId)
          } catch {
            // Capture is an optimisation; window listeners cover the rest.
          }
          editor.pointerId = event.pointerId
          editor.drawing = createShape(editor.tool, point)
          schedule()
        }

        const onMove = (event) => {
          if (!editor.drawing) return
          // The decisive guard: no button held means the pointerup never
          // arrived, so finish here instead of drawing a ghost forever.
          if (event.buttons === 0) {
            closeStroke(event)
            return
          }
          updateShape(editor.drawing, pointerPosition(event))
          schedule()
        }

        const onUp = (event) => {
          if (editor.drawing) closeStroke(event)
        }

        const onBlur = () => closeStroke(null)

        canvas.addEventListener('pointerdown', onDown)
        window.addEventListener('pointermove', onMove, true)
        window.addEventListener('pointerup', onUp, true)
        window.addEventListener('pointercancel', onUp, true)
        window.addEventListener('blur', onBlur)
        cleanups.push(() => {
          if (frame) cancelAnimationFrame(frame)
          canvas.removeEventListener('pointerdown', onDown)
          window.removeEventListener('pointermove', onMove, true)
          window.removeEventListener('pointerup', onUp, true)
          window.removeEventListener('pointercancel', onUp, true)
          window.removeEventListener('blur', onBlur)
        })
      }

      function createShape(kind, point) {
        if (kind === 'pen') return { kind: 'pen', points: [point], color: editor.color, width: editor.width }
        return { kind, start: point, end: point, color: editor.color, width: editor.width }
      }

      function updateShape(shape, point) {
        if (shape.kind === 'pen') {
          const last = shape.points[shape.points.length - 1]
          if (Math.hypot(point.x - last.x, point.y - last.y) > 1.5) shape.points.push(point)
          return
        }
        shape.end = point
      }

      async function finishShape(shape) {
        if (shape.kind === 'crop') {
          const rect = normalizeRect(shape)
          if (rect.w < 8 || rect.h < 8) {
            paint()
            return
          }
          await applyCrop(rect)
          return
        }
        const rect = normalizeRect(shape)
        const meaningful = shape.kind === 'pen'
          ? shape.points.length > 1
          : (rect.w > 3 || rect.h > 3)
        if (!meaningful) {
          paint()
          return
        }
        if (shape.kind === 'mosaic') shape.mosaic = buildMosaic(rect)
        editor.shapes.push(shape)
        editor.history.push({ kind: 'shape' })
        commitToBase(shape)
        paint()
      }

      function buildMosaic(rect) {
        const cell = Math.max(6, Math.round(editor.width * 2.4))
        const width = Math.max(1, Math.round(rect.w / cell))
        const height = Math.max(1, Math.round(rect.h / cell))
        const patch = document.createElement('canvas')
        patch.width = width
        patch.height = height
        const ctx = patch.getContext('2d')
        ctx.drawImage(editor.image, rect.x, rect.y, rect.w, rect.h, 0, 0, width, height)
        return { rect, patch }
      }

      async function applyCrop(rect) {
        const previousSrc = editor.image.src
        const previousShapes = editor.shapes.slice()
        const crop = document.createElement('canvas')
        crop.width = Math.max(1, Math.round(rect.w))
        crop.height = Math.max(1, Math.round(rect.h))
        crop.getContext('2d').drawImage(editor.image, rect.x, rect.y, rect.w, rect.h, 0, 0, crop.width, crop.height)
        const dataUrl = crop.toDataURL('image/png')
        editor.history.push({ kind: 'crop', src: previousSrc, shapes: previousShapes })
        const image = await loadImage(dataUrl)
        editor.image = image
        editor.canvas.width = image.naturalWidth
        editor.canvas.height = image.naturalHeight
        editor.shapes = []
        render()
      }

      function startText(point) {
        // Commit whatever text box is still open before opening the next one,
        // so writing three labels in a row keeps all three instead of silently
        // dropping the ones the user walked away from.
        commitOpenText()
        const textarea = document.createElement('textarea')
        textarea.className = 'dshot-text-input'
        const rect = editor.canvas.getBoundingClientRect()
        const scale = rect.width / editor.canvas.width
        const size = Math.max(18, editor.width * 7)
        textarea.style.left = `${rect.left + point.x * scale}px`
        textarea.style.top = `${rect.top + point.y * scale}px`
        textarea.style.fontSize = `${Math.max(12, size * scale)}px`
        textarea.style.color = editor.color
        textarea.style.borderColor = editor.color
        textarea.rows = 1
        document.body.append(textarea)
        editor.textNode = textarea
        let committed = false
        const commit = () => {
          if (committed) return
          committed = true
          if (editor.commitText === commit) editor.commitText = null
          const value = textarea.value.trim()
          textarea.remove()
          editor.textNode = null
          if (value.length > 0) {
            editor.shapes.push({ kind: 'text', x: point.x, y: point.y, text: value, color: editor.color, width: editor.width, size })
            editor.history.push({ kind: 'shape' })
          }
          render()
        }
        textarea.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            commit()
          } else if (event.key === 'Escape') {
            event.stopPropagation()
            committed = true
            textarea.remove()
            editor.textNode = null
          }
        })
        textarea.addEventListener('blur', commit)
        editor.commitText = commit
        requestAnimationFrame(() => textarea.focus())
      }

      /**
       * Nothing else may destroy a half-written label: switching tools, closing
       * the editor or starting another label all funnel through here.
       */
      function commitOpenText() {
        const commit = editor.commitText
        editor.commitText = null
        if (commit) commit()
      }

      function undo() {
        if (view !== 'editor') return
        const step = editor.history.pop()
        if (!step) return
        if (step.kind === 'shape') {
          editor.shapes.pop()
          render()
          return
        }
        if (step.kind === 'crop') {
          editor.shapes = step.shapes
          render()
          loadImage(step.src).then((image) => {
            editor.image = image
            editor.canvas.width = image.naturalWidth
            editor.canvas.height = image.naturalHeight
            render()
          }).catch(() => {})
        }
      }

      async function copy() {
        if (view !== 'editor') return
        try {
          const blob = await canvasBlob(editor.canvas)
          await request('copy', {
            method: 'POST',
            headers: { 'content-type': 'image/png' },
            body: blob,
          })
          toast(t('copied'))
          options.close()
        } catch (error) {
          toast(error?.message ?? t('copyFailed'), 'error')
        }
      }

      async function pin() {
        if (view !== 'editor') return
        try {
          const blob = await canvasBlob(editor.canvas)
          await request(`pin?name=${encodeURIComponent(lastMeta.name || defaultName())}`, {
            method: 'POST',
            headers: { 'content-type': 'image/png' },
            body: blob,
          })
          toast(t('pinDone'))
          options.close()
        } catch (error) {
          toast(error?.message ?? t('pinFailed'), 'error')
        }
      }

      async function save() {
        if (view !== 'editor') return
        try {
          const blob = await canvasBlob(editor.canvas)
          const name = lastMeta.name || defaultName()
          const { payload } = await request(`save?name=${encodeURIComponent(name)}`, {
            method: 'POST',
            headers: { 'content-type': 'image/png' },
            body: blob,
          })
          lastMeta.name = payload.value.name
          lastMeta.path = payload.value.path
          toast(`${t('saved')} ${payload.value.path}`)
        } catch (error) {
          toast(error?.message ?? t('saveFailed'), 'error')
        }
      }

      if (options.initial) void openCapture(options.initial)
      else showIdle('capture')

      return {
        destroy() {
          // The node was moved to <body>, so React will not remove it for us.
          root.remove()
          for (const cleanup of cleanups) {
            try {
              cleanup()
            } catch {
              // Disposal must not throw out of an unmount.
            }
          }
        },
      }
    }

    function CSS_escape(value) {
      if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(value)
      return String(value).replace(/["\\]/g, '\\$&')
    }

    function prettyAccelerator(accelerator) {
      return String(accelerator || DEFAULT_HOTKEY)
        .replace(/CommandOrControl|Command|Cmd/gi, '⌘')
        .replace(/Control|Ctrl/gi, '⌃')
        .replace(/Alt|Option/gi, '⌥')
        .replace(/Shift/gi, '⇧')
        .replace(/\+/g, '')
    }

    /**
     * The same accelerator spelled the way a Windows keyboard labels the keys.
     * Mac glyphs (⌃⌥⌘⇧) mean nothing to someone on a PC keyboard, and the
     * correspondence is mechanical: ⌃=Ctrl, ⌥=Alt, ⌘=Win, ⇧=Shift.
     */
    function keyboardNames(accelerator) {
      return String(accelerator || DEFAULT_HOTKEY)
        .split('+')
        .map((part) => {
          const token = part.trim()
          if (/^(CommandOrControl|Command|Cmd)$/i.test(token)) return 'Win'
          if (/^(Control|Ctrl)$/i.test(token)) return 'Ctrl'
          if (/^(Alt|Option)$/i.test(token)) return 'Alt'
          if (/^Shift$/i.test(token)) return 'Shift'
          return token.toUpperCase()
        })
        .join('+')
    }

    // ---------------------------------------------------------------- plugin

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT))
        const bound = ctx.locale.bind(NS)
        t = (key) => forPlatform(bound(key))
        ctx.effect(() => {
          installStyles()
          return () => {
            document.getElementById('dsh-shot-style')?.remove()
          }
        })
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register(
          { name: 'conversation.input.left', id: 'dsh-shot-entry', order: 40, locale: NS },
          ShotEntry,
        ))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register(
          { name: 'shell.overlay', id: 'dsh-shot-overlay', order: 30, locale: NS },
          ShotOverlay,
        ))

        // In-window fallback for the global hotkey: works even when the host
        // could not claim the accelerator system-wide.
        ctx.effect(() => {
          const onKey = (event) => {
            if (!matchesAccelerator(event, shared.status?.hotkey || DEFAULT_HOTKEY)) return
            if (shared.status?.hotkeyRegistered) return
            event.preventDefault()
            setOpen(true)
          }
          document.addEventListener('keydown', onKey, true)
          return () => document.removeEventListener('keydown', onKey, true)
        })
      },
    }
  },
})
