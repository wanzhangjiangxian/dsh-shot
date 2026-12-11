# Windows companion — global hotkey + always-on-top pins, no install required.
#
# Started by the plugin as:
#   powershell -NoProfile -STA -EncodedCommand <base64 of this file>
# with $env:DSH_SHOT_DIR (scratch dir) and $env:DSH_SHOT_HOTKEY ("Control+Alt+S").
#
# It speaks the same file protocol as the macOS helper, so the host module does
# not care which platform it is talking to:
#   <dir>/hotkey.trigger   touched on every hotkey press
#   <dir>/pin.json         {action:"pin",path,name} | {action:"closeAll"}
#   <dir>/helper.state.json  {pid,hotkeyRegistered,accelerator,at}
#   <dir>/helper.pid       single-instance guard
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$dir = $env:DSH_SHOT_DIR
$hotkey = $env:DSH_SHOT_HOTKEY
if (-not $hotkey) { $hotkey = 'Control+Alt+S' }
if (-not $dir) { throw 'DSH_SHOT_DIR is required' }

$trigger = Join-Path $dir 'hotkey.trigger'
$command = Join-Path $dir 'pin.json'
$stateFile = Join-Path $dir 'helper.state.json'
$pidFile = Join-Path $dir 'helper.pid'
$logFile = Join-Path $dir 'helper.log'

function Write-Log([string]$line) {
  try {
    $stamp = (Get-Date).ToString('HH:mm:ss')
    Add-Content -LiteralPath $logFile -Value "[$stamp] $line" -Encoding UTF8
  } catch { }
}

# One companion per scratch dir.
if (Test-Path -LiteralPath $pidFile) {
  $previous = (Get-Content -LiteralPath $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  if ($previous) {
    $alive = Get-Process -Id ([int]$previous) -ErrorAction SilentlyContinue
    if ($alive) { Write-Log "already running as $previous"; exit 0 }
  }
}
Set-Content -LiteralPath $pidFile -Value $PID -Encoding ASCII

Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @"
using System;
using System.Windows.Forms;
using System.Runtime.InteropServices;

public class DshHotkeyForm : Form
{
    [DllImport("user32.dll")] private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint mods, uint vk);
    [DllImport("user32.dll")] private static extern bool UnregisterHotKey(IntPtr hWnd, int id);
    private const int WM_HOTKEY = 0x0312;

    public bool Claim(uint mods, uint vk) { return RegisterHotKey(this.Handle, 1, mods, vk); }
    public void Release() { UnregisterHotKey(this.Handle, 1); }

    public event EventHandler Pressed;

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == WM_HOTKEY && m.WParam.ToInt32() == 1)
        {
            var handler = Pressed;
            if (handler != null) handler(this, EventArgs.Empty);
        }
        base.WndProc(ref m);
    }
}
"@

# "Control+Alt+S" -> RegisterHotKey flags + virtual key.
$modControl = 0x0002
$modAlt = 0x0001
$modShift = 0x0004
$modWin = 0x0008
$mods = 0
$keyName = ''
foreach ($part in $hotkey.Split('+')) {
  $token = $part.Trim()
  # `break` matters: switch -Regex keeps testing every branch, so without it a
  # modifier would also fall through to `default` and overwrite the key name.
  switch -Regex ($token) {
    '^(Control|Ctrl)$' { $mods = $mods -bor $modControl; break }
    '^(Alt|Option)$'   { $mods = $mods -bor $modAlt; break }
    '^(Shift)$'        { $mods = $mods -bor $modShift; break }
    '^(Cmd|Command|Super|Win|Meta)$' { $mods = $mods -bor $modWin; break }
    default { $keyName = $token; break }
  }
}
if (-not $keyName) { $keyName = 'S' }
$vk = [int][char]$keyName.ToUpper()[0]

$form = New-Object DshHotkeyForm
$form.ShowInTaskbar = $false
$form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
$form.StartPosition = 'Manual'
$form.Location = New-Object System.Drawing.Point(-3000, -3000)
$form.ClientSize = New-Object System.Drawing.Size(1, 1)
$form.Opacity = 0
$form.Show()

$registered = $false
try { $registered = $form.Claim([uint32]$mods, [uint32]$vk) } catch { Write-Log "claim failed: $($_.Exception.Message)" }
Write-Log "hotkey $hotkey registered=$registered"

$form.add_Pressed({
  try {
    Set-Content -LiteralPath $trigger -Value ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()) -Encoding ASCII
    Write-Log 'hotkey fired'
  } catch { Write-Log "trigger failed: $($_.Exception.Message)" }
})

$script:pins = New-Object System.Collections.ArrayList
$script:lastCommand = ''

function Show-Pin([string]$path) {
  try {
    $img = [System.Drawing.Image]::FromFile($path)
  } catch {
    Write-Log "pin skipped: $($_.Exception.Message)"
    return
  }
  $window = New-Object System.Windows.Forms.Form
  $window.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
  $window.TopMost = $true
  $window.StartPosition = 'Manual'
  $window.Location = New-Object System.Drawing.Point(90, 90)
  $window.ClientSize = New-Object System.Drawing.Size($img.Width, $img.Height)
  $window.BackgroundImage = $img
  $window.BackgroundImageLayout = [System.Windows.Forms.ImageLayout]::StretchImage
  $window.Show()
  [void]$script:pins.Add($window)
  Write-Log "pin shown $([System.IO.Path]::GetFileName($path))"
}

function Close-Pins() {
  foreach ($window in $script:pins) {
    try { $window.Close(); $window.Dispose() } catch { }
  }
  $script:pins.Clear()
  Write-Log 'pins closed'
}

$poller = New-Object System.Windows.Forms.Timer
$poller.Interval = 300
$poller.add_Tick({
  try {
    if (-not (Test-Path -LiteralPath $command)) { return }
    $stamp = (Get-Item -LiteralPath $command).LastWriteTimeUtc.Ticks
    if ($stamp -eq $script:lastCommand) { return }
    $script:lastCommand = $stamp
    $payload = Get-Content -LiteralPath $command -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($payload.action -eq 'pin' -and $payload.path) { Show-Pin $payload.path }
    elseif ($payload.action -eq 'closeAll') { Close-Pins }
  } catch { Write-Log "poller: $($_.Exception.Message)" }
})
$poller.Start()

$state = @{
  pid = $PID
  hotkeyRegistered = $registered
  accelerator = $hotkey
  axTrusted = $true
  monitors = $true
  at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
}
$state | ConvertTo-Json -Compress | Set-Content -LiteralPath $stateFile -Encoding UTF8

Write-Log "ready pid=$PID"
try {
  [System.Windows.Forms.Application]::Run($form)
} finally {
  try { $form.Release() } catch { }
  Close-Pins
  Remove-Item -LiteralPath $pidFile -ErrorAction SilentlyContinue
  Write-Log 'exited'
}
