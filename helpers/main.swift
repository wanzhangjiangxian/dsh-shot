// dsh-shot-helper — tiny native macOS companion for the dsh-shot plugin.
//
// Why this exists: the DSH host plugin runs in a Node worker that cannot reach
// Electron's globalShortcut / BrowserWindow. So the two native-only jobs live
// here instead:
//   1. Register a system-wide hotkey (Carbon RegisterEventHotKey, no
//      Accessibility permission required) and drop a trigger file when pressed.
//   2. Show "pinned" always-on-top image windows on demand.
//
// The plugin only ever talks to us through files inside
// ~/Library/Application Support/dsh-shot/ — no ports, no sockets, no auth.

import Cocoa
import Carbon.HIToolbox

// MARK: - Paths

let supportDir: String = {
    // --dir lets the plugin's test harness (and us) run the helper somewhere
    // writable without touching the real per-user state directory.
    if let index = CommandLine.arguments.firstIndex(of: "--dir"),
       index + 1 < CommandLine.arguments.count {
        let override = CommandLine.arguments[index + 1]
        try? FileManager.default.createDirectory(atPath: override, withIntermediateDirectories: true)
        return override
    }
    let path = ("~/Library/Application Support/dsh-shot" as NSString).expandingTildeInPath
    try? FileManager.default.createDirectory(atPath: path, withIntermediateDirectories: true)
    return path
}()

let triggerPath = supportDir + "/hotkey.trigger"
let pinPath = supportDir + "/pin.json"
let pidPath = supportDir + "/helper.pid"
let statePath = supportDir + "/helper.state.json"
/// Written by the plugin once an interactive capture has finished, so the
/// companion can bring the app forward at exactly the right moment.
let donePath = supportDir + "/capture.done"
let logPath = supportDir + "/helper.log"

/// The plugin reads this to report the *real* hotkey state (it cannot otherwise
/// tell whether Carbon accepted the combo, e.g. when another app owns it).
func writeState(hotkeyRegistered: Bool, accelerator: String) {
    let payload: [String: Any] = [
        "hotkeyRegistered": hotkeyRegistered,
        "accelerator": accelerator,
        "pid": Int(getpid()),
        "at": Int(Date().timeIntervalSince1970 * 1000),
        "axTrusted": AXIsProcessTrusted(),
        "monitors": globalKeyMonitor != nil,
    ]
    guard let data = try? JSONSerialization.data(withJSONObject: payload),
          let text = String(data: data, encoding: .utf8)
    else { return }
    try? text.write(toFile: statePath, atomically: true, encoding: .utf8)
}

func log(_ message: String) {
    let line = "[dsh-shot-helper] " + message + "\n"
    FileHandle.standardError.write(line.data(using: .utf8)!)
    // The plugin spawns us with stdio discarded, so keep a small on-disk log:
    // "the hotkey did nothing" has to stay diagnosable after the fact.
    guard let data = line.data(using: .utf8) else { return }
    if let handle = FileHandle(forWritingAtPath: logPath) {
        handle.seekToEndOfFile()
        handle.write(data)
        handle.closeFile()
    } else {
        try? data.write(to: URL(fileURLWithPath: logPath))
    }
}

// MARK: - Hotkey (Carbon)

private var hotKeyRef: EventHotKeyRef?
private var eventHandlerRef: EventHandlerRef?

/// Carbon virtual key codes for the characters we accept as a hotkey letter.
func carbonKeyCode(for character: String) -> UInt32? {
    let map: [String: Int] = [
        "a": kVK_ANSI_A, "b": kVK_ANSI_B, "c": kVK_ANSI_C, "d": kVK_ANSI_D,
        "e": kVK_ANSI_E, "f": kVK_ANSI_F, "g": kVK_ANSI_G, "h": kVK_ANSI_H,
        "i": kVK_ANSI_I, "j": kVK_ANSI_J, "k": kVK_ANSI_K, "l": kVK_ANSI_L,
        "m": kVK_ANSI_M, "n": kVK_ANSI_N, "o": kVK_ANSI_O, "p": kVK_ANSI_P,
        "q": kVK_ANSI_Q, "r": kVK_ANSI_R, "s": kVK_ANSI_S, "t": kVK_ANSI_T,
        "u": kVK_ANSI_U, "v": kVK_ANSI_V, "w": kVK_ANSI_W, "x": kVK_ANSI_X,
        "y": kVK_ANSI_Y, "z": kVK_ANSI_Z,
        "0": kVK_ANSI_0, "1": kVK_ANSI_1, "2": kVK_ANSI_2, "3": kVK_ANSI_3,
        "4": kVK_ANSI_4, "5": kVK_ANSI_5, "6": kVK_ANSI_6, "7": kVK_ANSI_7,
        "8": kVK_ANSI_8, "9": kVK_ANSI_9,
        "space": kVK_Space, "f1": kVK_F1, "f2": kVK_F2, "f3": kVK_F3,
        "f4": kVK_F4, "f5": kVK_F5, "f6": kVK_F6, "f7": kVK_F7, "f8": kVK_F8,
    ]
    guard let code = map[character.lowercased()] else { return nil }
    return UInt32(code)
}

/// Parses "Alt+Shift+S" style accelerators into Carbon (keyCode, modifiers).
func parseAccelerator(_ text: String) -> (UInt32, UInt32)? {
    let tokens = text.split(separator: "+").map { String($0).trimmingCharacters(in: .whitespaces) }
    guard !tokens.isEmpty else { return nil }
    var modifiers: UInt32 = 0
    var key: UInt32?
    for token in tokens {
        switch token.lowercased() {
        case "alt", "option", "opt", "⌥": modifiers |= UInt32(optionKey)
        case "shift", "⇧": modifiers |= UInt32(shiftKey)
        case "cmd", "command", "⌘", "commandorcontrol": modifiers |= UInt32(cmdKey)
        case "ctrl", "control", "⌃": modifiers |= UInt32(controlKey)
        default: key = carbonKeyCode(for: token)
        }
    }
    guard let code = key, modifiers != 0 else { return nil }
    return (code, modifiers)
}

/// Fired by the system on every press of the registered hotkey.
func onHotkeyPressed() {
    // Both routes are armed on purpose; the same physical press can therefore
    // arrive twice (Carbon *and* NSEvent). Debounce so a single press is single.
    let now = Date().timeIntervalSince1970
    if now - lastFireAt < 0.4 { return }
    lastFireAt = now
    let payload = "\(Int(now * 1000))\n"
    do {
        try payload.write(toFile: triggerPath, atomically: true, encoding: .utf8)
        log("hotkey fired")
    } catch {
        log("hotkey trigger write failed: \(error)")
    }
    // Deliberately do NOT activate yet: the region capture is interactive and
    // the user has to see the screen *underneath* the harness. The plugin
    // writes capture.done when the selection is over, and we activate then.
    awaitingCapture = now
}

/// Bring the harness to the front. AppKit activation needs no permission —
/// unlike `osascript`, which asks for Automation access and fails silently.
func activateHarness() {
    let apps = NSWorkspace.shared.runningApplications.filter { app in
        if app.isTerminated { return false }
        if app.bundleIdentifier?.lowercased().contains("deepseek") == true { return true }
        return app.localizedName == "DeepSeek Harness"
    }
    for app in apps {
        if #available(macOS 14.0, *) {
            app.activate()
        } else {
            app.activate(options: [.activateIgnoringOtherApps])
        }
        log("activated \(app.localizedName ?? "?") pid=\(app.processIdentifier)")
    }
    if apps.isEmpty { log("activate: harness not found among running apps") }
}

private func installCarbonHandler() -> Bool {
    var eventType = EventTypeSpec(
        eventClass: OSType(kEventClassKeyboard),
        eventKind: UInt32(kEventHotKeyPressed)
    )
    let callback: EventHandlerUPP = { _, _, _ -> OSStatus in
        DispatchQueue.main.async { onHotkeyPressed() }
        return noErr
    }
    // GetEventDispatcherTarget(), not GetApplicationEventTarget(): a bare
    // command-line companion never receives hotkey events on the application
    // target — it registers fine (noErr) and then silently never fires, which
    // is exactly how the first version behaved.
    let status = InstallEventHandler(
        GetEventDispatcherTarget(),
        callback,
        1,
        &eventType,
        nil,
        &eventHandlerRef
    )
    return status == noErr
}

func registerHotkey(_ accelerator: String) -> Bool {
    guard let (keyCode, modifiers) = parseAccelerator(accelerator) else {
        log("cannot parse accelerator: \(accelerator)")
        return false
    }
    if eventHandlerRef == nil && !installCarbonHandler() {
        log("InstallEventHandler failed")
        return false
    }
    var hotKeyID = EventHotKeyID(signature: OSType(0x44534854), id: 1) // 'DSHT'
    let status = RegisterEventHotKey(
        keyCode,
        modifiers,
        hotKeyID,
        GetEventDispatcherTarget(),
        0,
        &hotKeyRef
    )
    if status != noErr {
        log("RegisterEventHotKey failed with status \(status) for \(accelerator)")
        hotKeyRef = nil
        return false
    }
    log("hotkey registered: \(accelerator)")
    return true
}

/// Monitors installed for the fallback path, kept alive for the process lifetime.
private var globalKeyMonitor: Any?
private var localKeyMonitor: Any?
/// Debounce shared by every route that can report the same physical press.
private var lastFireAt: TimeInterval = 0

/// Second, independent route to the same hotkey: an NSEvent monitor. Carbon
/// needs no permission but has proven flaky in a bare CLI process; NSEvent is
/// rock solid once Accessibility is granted. Running both means one of them
/// fires as long as either route is available, and the log says which one.
func installEventMonitors(_ accelerator: String) {
    guard let (keyCode, modifiers) = parseAccelerator(accelerator) else { return }
    // Carbon modifier mask -> NSEvent flags for the same physical chord.
    var flags: NSEvent.ModifierFlags = []
    if modifiers & UInt32(controlKey) != 0 { flags.insert(.control) }
    if modifiers & UInt32(optionKey) != 0 { flags.insert(.option) }
    if modifiers & UInt32(shiftKey) != 0 { flags.insert(.shift) }
    if modifiers & UInt32(cmdKey) != 0 { flags.insert(.command) }
    // Compare against the raw key code independently of the current layout.
    let keyCodeInt = Int(keyCode)
    globalKeyMonitor = NSEvent.addGlobalMonitorForEvents(matching: [.keyDown]) { event in
        if monitorMatches(event, keyCode: keyCodeInt, flags: flags) {
            log("hotkey fired via NSEvent (global)")
            onHotkeyPressed()
        }
    }
    localKeyMonitor = NSEvent.addLocalMonitorForEvents(matching: [.keyDown]) { event in
        if monitorMatches(event, keyCode: keyCodeInt, flags: flags) {
            log("hotkey fired via NSEvent (local)")
            onHotkeyPressed()
        }
        return event
    }
    log("event monitors installed (accessibility=\(AXIsProcessTrusted() ? "yes" : "no"))")
}

private func monitorMatches(_ event: NSEvent, keyCode: Int, flags: NSEvent.ModifierFlags) -> Bool {
    guard Int(event.keyCode) == keyCode else { return false }
    // Ignore caps lock / fn noise but keep the four real modifiers strict.
    let interesting: NSEvent.ModifierFlags = [.control, .option, .shift, .command]
    return event.modifierFlags.intersection(interesting) == flags
}

/// Combos tried in order when the requested one is already owned by another
/// app. Whatever wins is written to helper.state.json and shown in the UI, so a
/// taken hotkey can never leave the user with a silently dead key.
let HOTKEY_CANDIDATES = [
    "Control+Option+S",
    "Control+Option+X",
    "Control+Shift+S",
    "Option+Shift+X",
    "Control+Option+A",
]

/// Register the preferred combo, falling back down the ladder. Returns the
/// accelerator that actually took effect, or nil when every candidate failed.
func registerFirstAvailable(_ preferred: String) -> String? {
    var ladder = [preferred]
    for candidate in HOTKEY_CANDIDATES where candidate.lowercased() != preferred.lowercased() {
        ladder.append(candidate)
    }
    for candidate in ladder {
        if registerHotkey(candidate) { return candidate }
    }
    return nil
}

// MARK: - Pinned windows

final class PinWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

final class Pinner {
    static let shared = Pinner()
    private var windows: [PinWindow] = []
    private var cascade = 0

    func show(path: String) {
        guard let image = NSImage(contentsOfFile: path) else {
            log("pin: cannot load image at \(path)")
            return
        }
        let size = image.size
        guard size.width > 1, size.height > 1 else {
            log("pin: image has no usable size")
            return
        }

        // Fit inside 80% of the screen the pointer is on, never upscale.
        let screen = NSScreen.main ?? NSScreen.screens.first!
        let visible = screen.visibleFrame
        let maxWidth = visible.width * 0.8
        let maxHeight = visible.height * 0.8
        let scale = min(1.0, min(maxWidth / size.width, maxHeight / size.height))
        let width = (size.width * scale).rounded()
        let height = (size.height * scale).rounded()

        let offset = CGFloat(cascade % 6) * 24
        cascade += 1
        let origin = NSPoint(
            x: visible.midX - width / 2 + offset,
            y: visible.midY - height / 2 - offset
        )

        let window = PinWindow(
            contentRect: NSRect(x: origin.x, y: origin.y, width: width, height: height),
            styleMask: [.borderless],
            backing: .buffered,
            defer: false
        )
        window.isOpaque = true
        window.backgroundColor = .black
        window.hasShadow = true
        window.level = .floating
        window.isMovableByWindowBackground = true
        window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        window.animationBehavior = .none

        let container = NSView(frame: NSRect(x: 0, y: 0, width: width, height: height))
        container.wantsLayer = true
        container.layer?.backgroundColor = NSColor.black.cgColor
        container.layer?.cornerRadius = 6
        container.layer?.masksToBounds = true
        container.layer?.borderWidth = 1
        container.layer?.borderColor = NSColor.white.withAlphaComponent(0.14).cgColor

        let imageView = NSImageView(frame: container.bounds)
        imageView.image = image
        imageView.imageScaling = .scaleProportionallyUpOrDown
        imageView.autoresizingMask = [.width, .height]
        imageView.animates = false
        container.addSubview(imageView)

        let close = NSButton(frame: NSRect(x: 6, y: height - 26, width: 20, height: 20))
        close.title = "✕"
        close.isBordered = false
        close.font = NSFont.systemFont(ofSize: 12, weight: .semibold)
        close.contentTintColor = .white
        close.wantsLayer = true
        close.layer?.backgroundColor = NSColor.black.withAlphaComponent(0.45).cgColor
        close.layer?.cornerRadius = 10
        close.target = self
        close.action = #selector(closeFromButton(_:))
        close.autoresizingMask = [.minYMargin]
        container.addSubview(close)

        window.contentView = container
        // Set alpha directly: an animator proxy in a background accessory app is
        // one more thing that can silently leave the window invisible.
        window.alphaValue = 1
        window.orderFrontRegardless()
        window.makeKeyAndOrderFront(nil)

        windows.append(window)
        log("pin shown \(Int(width))x\(Int(height)) at \(Int(origin.x)),\(Int(origin.y)) <- \(path)")
    }

    @objc private func closeFromButton(_ sender: NSButton) {
        sender.window?.close()
    }

    func prune() {
        windows.removeAll { !$0.isVisible }
    }

    func closeAll() {
        for window in windows { window.close() }
        windows.removeAll()
    }
}

// MARK: - Command channel (pin.json)

var lastPinStamp: String = ""

private var lastDoneStamp = ""
/// When the last hotkey press happened, so a missing capture.done can time out.
var awaitingCapture: TimeInterval = 0

func pollCommands() {
    pollCaptureDone()
    guard let attrs = try? FileManager.default.attributesOfItem(atPath: pinPath),
          let modified = attrs[.modificationDate] as? Date
    else { return }
    let stamp = "\(modified.timeIntervalSince1970)"
    guard stamp != lastPinStamp else { return }
    lastPinStamp = stamp
    guard let data = FileManager.default.contents(atPath: pinPath),
          let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    else { return }
    let action = (object["action"] as? String) ?? "pin"
    switch action {
    case "pin":
        if let path = object["path"] as? String {
            Pinner.shared.show(path: path)
        }
    case "closeAll":
        Pinner.shared.closeAll()
    default:
        log("unknown command action: \(action)")
    }
    Pinner.shared.prune()
}

/// Bring the harness forward once the interactive selection is over. A hotkey
/// press with no completion within 8s (cancelled shot, plugin restarted) still
/// activates, so the user is never left wondering whether the key worked.
func pollCaptureDone() {
    guard awaitingCapture > 0 else { return }
    if let attrs = try? FileManager.default.attributesOfItem(atPath: donePath),
       let modified = attrs[.modificationDate] as? Date {
        let stamp = "\(modified.timeIntervalSince1970)"
        if stamp != lastDoneStamp {
            lastDoneStamp = stamp
            awaitingCapture = 0
            log("capture done, activating")
            activateHarness()
            return
        }
    }
    if Date().timeIntervalSince1970 - awaitingCapture > 8 {
        awaitingCapture = 0
        log("capture done timed out, activating anyway")
        activateHarness()
    }
}

// MARK: - Process guard

func ensureSingleInstance() {
    if let existing = FileManager.default.contents(atPath: pidPath),
       let text = String(data: existing, encoding: .utf8),
       let pid = Int32(text.trimmingCharacters(in: .whitespacesAndNewlines)),
       pid > 0, kill(pid, 0) == 0, pid != getpid() {
        log("already running as pid \(pid), exiting")
        exit(0)
    }
    try? "\(getpid())".write(toFile: pidPath, atomically: true, encoding: .utf8)
}

func cleanupAndExit() -> Never {
    try? FileManager.default.removeItem(atPath: pidPath)
    if let ref = hotKeyRef { UnregisterEventHotKey(ref) }
    exit(0)
}

// MARK: - Boot

// Args: --hotkey "Control+Option+S"   --no-hotkey   --selftest
let arguments = CommandLine.arguments
var accelerator = "Control+Option+S"
var wantsHotkey = true
var selftest = false
var dispatchTest = false
var index = 1
while index < arguments.count {
    switch arguments[index] {
    case "--hotkey":
        if index + 1 < arguments.count { accelerator = arguments[index + 1] }
        index += 2
    case "--no-hotkey":
        wantsHotkey = false
        index += 1
    case "--selftest":
        selftest = true
        index += 1
    case "--selftest-dispatch":
        dispatchTest = true
        index += 1
    default:
        index += 1
    }
}

// Fresh log per run; the file only has to survive as long as this process.
try? FileManager.default.removeItem(atPath: logPath)

ensureSingleInstance()

if selftest {
    // Used by the plugin's own checks: prove Carbon can claim the combo.
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    let ok = registerHotkey(accelerator)
    print(ok ? "hotkey-ok" : "hotkey-failed")
    cleanupAndExit()
}

if dispatchTest {
    // Proves the handler is wired to a target that actually dispatches: a
    // synthetic kEventHotKeyPressed routed through the same target must reach
    // the callback and write the trigger file. Registration returning noErr
    // alone (the v1 behaviour) turned out to mean nothing.
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    app.finishLaunching()
    guard registerHotkey(accelerator) else {
        print("hotkey-failed")
        cleanupAndExit()
    }
    try? FileManager.default.removeItem(atPath: triggerPath)
    var event: EventRef?
    let created = CreateEvent(
        nil,
        OSType(kEventClassKeyboard),
        OSType(kEventHotKeyPressed),
        GetCurrentEventTime(),
        EventAttributes(kEventAttributeNone),
        &event
    )
    if created == noErr, let event {
        SendEventToEventTarget(event, GetEventDispatcherTarget())
        ReleaseEvent(event)
    }
    RunLoop.current.run(until: Date().addingTimeInterval(0.8))
    let wrote = FileManager.default.fileExists(atPath: triggerPath)
    print(wrote ? "dispatch-ok" : "dispatch-failed")
    cleanupAndExit()
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
app.finishLaunching()

var effective = accelerator
if wantsHotkey {
    if let winner = registerFirstAvailable(accelerator) {
        effective = winner
    } else {
        log("running without a global hotkey (every candidate was taken)")
    }
    // Armed even when Carbon said yes: the monitors are the fallback that makes
    // the key work when Carbon registers but never delivers.
    installEventMonitors(effective)
}
writeState(hotkeyRegistered: wantsHotkey && hotKeyRef != nil, accelerator: effective)

signal(SIGTERM) { _ in cleanupAndExit() }
signal(SIGINT) { _ in cleanupAndExit() }
atexit { try? FileManager.default.removeItem(atPath: pidPath) }

// 250ms is well under human perception and costs nothing measurable.
Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { _ in
    pollCommands()
}

log("ready (pid \(getpid()))")
app.run()
