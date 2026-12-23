# Uchumika for Windows - tray icon, the "Next activities" panel on the desktop (bottom right) and reminder pop-ups.
# Started hidden by launcher.js. Reads desk.json, which the app writes through the local Uchumika program.
param([string]$Data, [string]$Port, [string]$Icon, [string]$Dir, [int]$Parent)
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -Namespace UchDesk -Name Win -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")] public static extern bool ReleaseCapture();
[DllImport("user32.dll")] public static extern int SendMessage(System.IntPtr h, int m, int w, int l);
'@
[UchDesk.Win]::SetProcessDPIAware() | Out-Null
[System.Windows.Forms.Application]::EnableVisualStyles()

$base = "http://localhost:$Port"
function Post([string]$p) { try { Invoke-WebRequest -UseBasicParsing -Method Post -Uri ($base + $p) -TimeoutSec 5 | Out-Null } catch {} }
function NowMs { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
$prefFile = Join-Path $Dir 'desk-prefs.txt'
$firedFile = Join-Path $Dir 'desk-fired.txt'
$script:show = $true
if ((Test-Path $prefFile) -and ((Get-Content $prefFile -Raw) -match '0')) { $script:show = $false }
$script:fired = @{}
if (Test-Path $firedFile) { Get-Content $firedFile | ForEach-Object { if ($_ -match '^(.+)\t(\d+)$') { $script:fired[$matches[1]] = [int64]$matches[2] } } }
$script:state = $null
$script:stamp = [datetime]::MinValue

# ---- the panel ----
$form = New-Object System.Windows.Forms.Form
$form.FormBorderStyle = 'None'
$form.ShowInTaskbar = $false
$form.StartPosition = 'Manual'
$form.TopMost = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(11, 93, 99)
$form.Text = 'Uchumika Family App'
$g = $form.CreateGraphics(); $script:s = $g.DpiX / 96; $g.Dispose()
$S = $script:s
$W = [int](320 * $S); $H = [int](176 * $S)
$form.ClientSize = New-Object System.Drawing.Size($W, $H)
$wa = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$form.Location = New-Object System.Drawing.Point(($wa.Right - $W - [int](14 * $S)), ($wa.Bottom - $H - [int](14 * $S)))
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$r = [int](16 * $S)
$path.AddArc(0, 0, $r, $r, 180, 90); $path.AddArc($W - $r, 0, $r, $r, 270, 90)
$path.AddArc($W - $r, $H - $r, $r, $r, 0, 90); $path.AddArc(0, $H - $r, $r, $r, 90, 90); $path.CloseFigure()
$form.Region = New-Object System.Drawing.Region($path)
$fTitle = New-Object System.Drawing.Font('Segoe UI', 9, [System.Drawing.FontStyle]::Bold)
$fItem = New-Object System.Drawing.Font('Segoe UI Semibold', 10)
$fWhen = New-Object System.Drawing.Font('Segoe UI', 8.5)
$gold = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(232, 186, 72))
$white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
$grey = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(207, 227, 227))
$linePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(40, 255, 255, 255))
$fmt = New-Object System.Drawing.StringFormat; $fmt.Trimming = 'EllipsisCharacter'; $fmt.FormatFlags = 'NoWrap'

function Label([string]$k, [string]$def) { $v = $null; if ($script:state -and $script:state.labels) { $v = $script:state.labels.$k }; if ($v) { $v } else { $def } }
function Rows {
  $out = @()
  if (-not $script:state) { return $out }
  $today = (Get-Date).ToString('yyyy-MM-dd'); $now = NowMs
  foreach ($x in @($script:state.next)) {
    if (-not $x) { continue }
    if ($x.day -and ([string]$x.day) -lt $today) { continue }
    if ((-not $x.day) -and $x.at -and ([int64]$x.at) -lt ($now - 3600000)) { continue }
    $out += $x
  }
  return $out | Select-Object -First 3
}
$form.add_Paint({
  param($o, $e)
  $gr = $e.Graphics; $gr.TextRenderingHint = 'ClearTypeGridFit'
  $S = $script:s; $pad = 14 * $S; $w = $form.ClientSize.Width - 2 * $pad
  $title = (Label 'title' 'Next activities')
  $fam = (Label 'family' '')
  if ($fam) { $title = $title + ' - ' + $fam }
  $gr.DrawString($title, $fTitle, $gold, (New-Object System.Drawing.RectangleF($pad, (10 * $S), $w, (20 * $S))), $fmt)
  $y = 34 * $S
  $rows = @(Rows)
  if (-not $script:state) {
    $gr.DrawString('Open Uchumika and sign in to see your next activities here.', $fWhen, $grey, (New-Object System.Drawing.RectangleF($pad, $y, $w, (60 * $S))))
  } elseif ($rows.Count -eq 0) {
    $gr.DrawString((Label 'empty' 'Nothing coming up'), $fWhen, $grey, (New-Object System.Drawing.RectangleF($pad, $y, $w, (20 * $S))), $fmt)
  } else {
    $i = 0
    foreach ($x in $rows) {
      if ($i -gt 0) { $gr.DrawLine($linePen, $pad, $y - 3 * $S, $pad + $w, $y - 3 * $S) }
      $gr.DrawString([string]$x.title, $fItem, $white, (New-Object System.Drawing.RectangleF($pad, $y, $w, (20 * $S))), $fmt)
      $gr.DrawString([string]$x.when, $fWhen, $grey, (New-Object System.Drawing.RectangleF($pad, ($y + 19 * $S), $w, (18 * $S))), $fmt)
      $y += 44 * $S; $i++
    }
  }
})
# drag the panel to move it; double-click opens Uchumika
$form.add_MouseDown({ param($o, $e) if ($e.Clicks -ge 2) { Post "/api/open"; return }; if ($e.Button -eq "Left") { [UchDesk.Win]::ReleaseCapture() | Out-Null; [UchDesk.Win]::SendMessage($form.Handle, 0xA1, 2, 0) | Out-Null } })

# ---- tray icon ----
$ni = New-Object System.Windows.Forms.NotifyIcon
try { $ni.Icon = New-Object System.Drawing.Icon($Icon) } catch { $ni.Icon = [System.Drawing.SystemIcons]::Information }
$ni.Text = 'Uchumika Family App'
$ni.Visible = $true
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$miOpen = New-Object System.Windows.Forms.ToolStripMenuItem('Open Uchumika Family App')
$miShow = New-Object System.Windows.Forms.ToolStripMenuItem('Show on desktop')
$miQuit = New-Object System.Windows.Forms.ToolStripMenuItem('Quit')
$miShow.Checked = $script:show
[void]$menu.Items.Add($miOpen); [void]$menu.Items.Add($miShow); [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator)); [void]$menu.Items.Add($miQuit)
$ni.ContextMenuStrip = $menu
$miOpen.add_Click({ Post '/api/open' })
$ni.add_MouseDoubleClick({ Post '/api/open' })
$ni.add_BalloonTipClicked({ Post '/api/open' })
$miShow.add_Click({
  $script:show = -not $script:show; $miShow.Checked = $script:show
  Set-Content -Path $prefFile -Value ($(if ($script:show) { '1' } else { '0' }))
  if ($script:show) { $form.Show() } else { $form.Hide() }
})
$miQuit.add_Click({ $ni.Visible = $false; Post '/api/quit'; [System.Windows.Forms.Application]::Exit() })

function SaveFired { $now = NowMs; $lines = @(); foreach ($k in @($script:fired.Keys)) { if ($script:fired[$k] -gt ($now - 3 * 86400000)) { $lines += ($k + "`t" + $script:fired[$k]) } else { $script:fired.Remove($k) } }; Set-Content -Path $firedFile -Value $lines -Encoding UTF8 }
function Pop([string]$t, [string]$b) { if (-not $t) { $t = 'Uchumika Family App' }; if (-not $b) { $b = ' ' }; $ni.ShowBalloonTip(15000, $t, $b, [System.Windows.Forms.ToolTipIcon]::Info) }
function Load {
  if (-not (Test-Path $Data)) { return }
  $st = (Get-Item $Data).LastWriteTimeUtc
  if ($st -eq $script:stamp) { return }
  $script:stamp = $st
  try { $script:state = [IO.File]::ReadAllText($Data, [Text.Encoding]::UTF8) | ConvertFrom-Json } catch { return }
  $miOpen.Text = (Label 'open' 'Open Uchumika Family App'); $miShow.Text = (Label 'widget' 'Show on desktop'); $miQuit.Text = (Label 'quit' 'Quit')
  $form.Invalidate()
}
function Check {
  if (-not $script:state) { return }
  $now = NowMs; $ch = $false
  foreach ($x in @($script:state.instant)) {
    if (-not $x) { continue }; $k = 'i' + $x.id
    if (-not $script:fired.ContainsKey($k)) { $script:fired[$k] = $now; $ch = $true; if (([int64]$x.id) -gt ($now - 600000)) { Pop $x.title $x.body } }
  }
  foreach ($x in @($script:state.reminders)) {
    if (-not $x) { continue }; $at = [int64]$x.at; $k = [string]$at + '|' + $x.title
    if ($at -le $now -and $at -gt ($now - 1800000) -and -not $script:fired.ContainsKey($k)) { $script:fired[$k] = $now; $ch = $true; Pop $x.title $x.body }
  }
  if ($ch) { SaveFired }
}
$script:ticks = 0
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 2000
$timer.add_Tick({
  Load; Check
  $script:ticks++
  if ($script:ticks % 30 -eq 0) { $form.Invalidate() }
  if ($Parent -gt 0 -and -not (Get-Process -Id $Parent -ErrorAction SilentlyContinue)) { $ni.Visible = $false; [System.Windows.Forms.Application]::Exit() }
})
Load
$timer.Start()
if ($script:show) { $form.Show() }
[System.Windows.Forms.Application]::Run()
$ni.Visible = $false
$ni.Dispose()
