# Windows capture helper — one shot per call, no window.
#
#   powershell -NoProfile -STA -EncodedCommand <base64 of this file>
#   with $env:DSH_SHOT_MODE / DSH_SHOT_OUT / DSH_SHOT_DELAY set
#
# Modes:
#   screen  grab the virtual desktop immediately
#   region  hand off to the system snip overlay (Win+Shift+S), then take the
#           result off the clipboard
#   window  same overlay; Windows 11 lets the user pick a window there
#
# Exit codes: 0 wrote the file, 2 the user cancelled, 1 anything else.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$mode = $env:DSH_SHOT_MODE
$out = $env:DSH_SHOT_OUT
$delay = 0
[void][int]::TryParse($env:DSH_SHOT_DELAY, [ref]$delay)

function Save-Screen([string]$path) {
  $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  try {
    $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $bmp.Size)
  } finally {
    $g.Dispose()
  }
  try {
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $bmp.Dispose()
  }
}

function Save-Clipboard([string]$path) {
  if (-not [System.Windows.Forms.Clipboard]::ContainsImage()) { return $false }
  $img = [System.Windows.Forms.Clipboard]::GetImage()
  if ($null -eq $img) { return $false }
  try {
    $img.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $img.Dispose()
  }
  return $true
}

try {
  if ($delay -gt 0) { Start-Sleep -Seconds ([Math]::Min($delay, 30)) }

  if ($mode -eq 'screen') {
    Save-Screen $out
    exit 0
  }

  # Region and window both go through the OS overlay, which is the only way to
  # get a native selection UI without shipping our own window procedure.
  try { [System.Windows.Forms.Clipboard]::Clear() } catch { }
  Start-Process 'ms-screenclip:'
  $deadline = (Get-Date).AddSeconds(90)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 250
    if (Test-Path -LiteralPath $out) { exit 0 }
    if (Save-Clipboard $out) { exit 0 }
  }
  exit 2
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
