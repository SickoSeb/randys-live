# Randy's Board - Waechter. Laeuft im Hintergrund und haelt die drei Fernseher richtig:
#  - erkennt die Bildschirme (Position, Groesse, DPI), sortiert von links nach rechts
#  - je Bildschirm ein Browser-Fenster im Vollbild: links / mitte / rechts
#  - setzt Fenster neu, wenn Windows sie verschoben hat (Fernseher aus/an), startet abgestuerzte neu
#  - Zeitplan aus zeiten.txt: offen = Board, zu = schwarz (oder Signal aus), Ruhetage
#  - Sondermodus aus modus.txt: test (Rahmenbild), jetzt (Board sofort), pause (alles zu)
#  - seit 05.12.2026: haelt Windows wach (nie Ruhemodus) und meldet alle 10 min ein Lebenszeichen (board/puls)
#   waechter.ps1            Dauerbetrieb (prueft alle 20 s)
#   waechter.ps1 -Einmal    eine Pruefung, dann Ende
#   waechter.ps1 -Probe     drei kleine Fenster nebeneinander auf dem ersten Bildschirm (Buero-Test)
param([switch]$Einmal, [switch]$Probe)

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$logDatei = Join-Path $root 'board.log'
$SEITEN = @('links', 'mitte', 'rechts')

function Log($t) {
    try {
        if ((Test-Path $logDatei) -and (Get-Item $logDatei).Length -gt 1MB) { Move-Item $logDatei ($logDatei + '.alt') -Force }
        Add-Content -Path $logDatei -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $t)
    } catch {}
}

# nur ein Waechter gleichzeitig
$mxName = 'Local\RandysBoardWaechter' + $(if ($Probe) { 'Probe' } else { '' })
try { $mx = New-Object System.Threading.Mutex($false, $mxName); if (-not $mx.WaitOne(0)) { exit 0 } }
catch [System.Threading.AbandonedMutexException] { }   # Vorgaenger abgestuerzt: weiter
catch { exit 0 }

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class RBW {
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }
    delegate bool MonEnum(IntPtr h, IntPtr dc, ref RECT r, IntPtr d);
    delegate bool WinEnum(IntPtr h, IntPtr p);
    [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, MonEnum f, IntPtr d);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern bool GetMonitorInfo(IntPtr h, ref MONITORINFO mi);
    [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr h, int type, out uint x, out uint y);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
    [DllImport("user32.dll")] static extern bool EnumWindows(WinEnum f, IntPtr p);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern void mouse_event(uint f, int dx, int dy, uint d, UIntPtr e);
    static void Pm() { try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch { } }   // pro Bildschirm, echte Pixel

    // x, y, Breite, Hoehe, DPI, Hauptbildschirm(1/0)
    public static List<int[]> Monitore() {
        Pm();
        var l = new List<int[]>();
        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, delegate (IntPtr h, IntPtr dc, ref RECT r, IntPtr d) {
            var mi = new MONITORINFO(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
            GetMonitorInfo(h, ref mi);
            uint dx = 96, dy = 96; try { GetDpiForMonitor(h, 0, out dx, out dy); } catch { }
            l.Add(new int[] { mi.rcMonitor.L, mi.rcMonitor.T, mi.rcMonitor.R - mi.rcMonitor.L, mi.rcMonitor.B - mi.rcMonitor.T, (int)dx, (mi.dwFlags & 1) == 1 ? 1 : 0 });
            return true;
        }, IntPtr.Zero);
        l.Sort((a, b) => a[0] != b[0] ? a[0].CompareTo(b[0]) : a[1].CompareTo(b[1]));
        return l;
    }
    // groesstes sichtbares Browserfenster des Prozesses: hwnd, x, y, w, h
    public static long[] Fenster(int pid) {
        Pm();
        long[] best = null;
        EnumWindows(delegate (IntPtr h, IntPtr p) {
            uint wp; GetWindowThreadProcessId(h, out wp);
            if (wp != (uint)pid || !IsWindowVisible(h)) return true;
            var sb = new StringBuilder(64); GetClassName(h, sb, 64);
            if (sb.ToString() != "Chrome_WidgetWin_1") return true;
            RECT r; GetWindowRect(h, out r);
            long a = (long)(r.R - r.L) * (r.B - r.T);
            if (best == null || a > best[3] * best[4]) best = new long[] { h.ToInt64(), r.L, r.T, r.R - r.L, r.B - r.T };
            return true;
        }, IntPtr.Zero);
        return best;
    }
    public static void Setze(long hwnd, int x, int y, int w, int h) { Pm(); SetWindowPos(new IntPtr(hwnd), IntPtr.Zero, x, y, w, h, 0x0004 | 0x0040); }
    public static void SignalAus() { PostMessage(new IntPtr(0xffff), 0x0112, new IntPtr(0xF170), new IntPtr(2)); }
    public static void SignalAn() { mouse_event(1, 1, 0, 0, UIntPtr.Zero); mouse_event(1, -1, 0, 0, UIntPtr.Zero); }

    // ---- Aufloesung der Fernseher (z. B. 1280x720: Grafik muss nur 44 % der Bildpunkte rechnen, der Fernseher skaliert hoch) ----
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public struct DISPLAY_DEVICE { public int cb; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string DeviceName;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceString; public int StateFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceID; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceKey; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public struct DEVMODE { [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmDeviceName;
        public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra; public int dmFields;
        public int dmPositionX, dmPositionY, dmDisplayOrientation, dmDisplayFixedOutput;
        public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmFormName;
        public short dmLogPixels; public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency;
        public int dmICMMethod, dmICMIntent, dmMediaType, dmDitherType, dmReserved1, dmReserved2, dmPanningWidth, dmPanningHeight; }
    [DllImport("user32.dll", CharSet = CharSet.Ansi)] static extern bool EnumDisplayDevices(string dev, int i, ref DISPLAY_DEVICE dd, int f);
    [DllImport("user32.dll", CharSet = CharSet.Ansi)] static extern bool EnumDisplaySettings(string dev, int mode, ref DEVMODE dm);
    [DllImport("user32.dll", CharSet = CharSet.Ansi)] static extern int ChangeDisplaySettingsEx(string dev, ref DEVMODE dm, IntPtr hwnd, int flags, IntPtr p);
    [DllImport("user32.dll", CharSet = CharSet.Ansi)] static extern int ChangeDisplaySettingsEx(string dev, IntPtr dm, IntPtr hwnd, int flags, IntPtr p);
    static DEVMODE Neu() { var d = new DEVMODE(); d.dmSize = (short)Marshal.SizeOf(typeof(DEVMODE)); return d; }
    // Ergebnis: Text fuers Protokoll; "" = nichts zu tun
    public static string Aufloesung(int w, int h) {
        Pm();
        var liste = new List<KeyValuePair<string, DEVMODE>>();
        var dd = new DISPLAY_DEVICE(); dd.cb = Marshal.SizeOf(typeof(DISPLAY_DEVICE));
        for (int i = 0; EnumDisplayDevices(null, i, ref dd, 0); i++) {
            if ((dd.StateFlags & 1) != 0) { var cur = Neu(); if (EnumDisplaySettings(dd.DeviceName, -1, ref cur)) liste.Add(new KeyValuePair<string, DEVMODE>(dd.DeviceName, cur)); }
            dd = new DISPLAY_DEVICE(); dd.cb = Marshal.SizeOf(typeof(DISPLAY_DEVICE));
        }
        bool alle = true; foreach (var kv in liste) if (kv.Value.dmPelsWidth != w || kv.Value.dmPelsHeight != h) alle = false;
        if (alle || liste.Count == 0) return "";
        liste.Sort((a, b) => a.Value.dmPositionX != b.Value.dmPositionX ? a.Value.dmPositionX.CompareTo(b.Value.dmPositionX) : a.Value.dmPositionY.CompareTo(b.Value.dmPositionY));
        var sb = new StringBuilder(); int x = 0;
        foreach (var kv in liste) {
            // nur Modi, die der Bildschirm wirklich kann; bevorzugt gleiche Bildwiederholrate
            DEVMODE best = Neu(); bool gef = false; var m = Neu();
            for (int k = 0; EnumDisplaySettings(kv.Key, k, ref m); k++) {
                if (m.dmPelsWidth == w && m.dmPelsHeight == h && m.dmBitsPerPel >= 24) {
                    if (!gef || Math.Abs(m.dmDisplayFrequency - kv.Value.dmDisplayFrequency) < Math.Abs(best.dmDisplayFrequency - kv.Value.dmDisplayFrequency)) { best = m; gef = true; }
                }
                m = Neu();
            }
            int bw = gef ? w : kv.Value.dmPelsWidth;
            var d = gef ? best : kv.Value;
            d.dmSize = (short)Marshal.SizeOf(typeof(DEVMODE));
            d.dmPositionX = x; d.dmPositionY = 0; d.dmFields = 0x20 | (gef ? 0x80000 | 0x100000 | 0x400000 : 0);
            int rc = ChangeDisplaySettingsEx(kv.Key, ref d, IntPtr.Zero, 0x01 | 0x10000000, IntPtr.Zero);
            sb.Append(kv.Key.Replace("\\\\.\\", "") + ": " + (gef ? w + "x" + h + "@" + best.dmDisplayFrequency : "Modus fehlt, bleibt " + kv.Value.dmPelsWidth + "x" + kv.Value.dmPelsHeight) + " (" + rc + ") ");
            x += bw;
        }
        ChangeDisplaySettingsEx(null, IntPtr.Zero, IntPtr.Zero, 0, IntPtr.Zero);
        return sb.ToString().Trim();
    }
}
'@

# ---------------- Zeitplan und Modus ----------------
function Einstellungen {
    $z = @{ AN_MO_FR = '10:50'; AN_SA_SO = '13:50'; AUS = '21:30'; RUHETAGE = ''; AUS_MODUS = 'schwarz'; AUFLOESUNG = '1280x720' }
    try {
        Get-Content (Join-Path $root 'zeiten.txt') | ForEach-Object {
            if ($_ -match '^\s*([A-Z_]+)\s*=\s*(.*?)\s*$') { $z[$Matches[1]] = $Matches[2] }
        }
    } catch {}
    $z
}
function Minuten($hhmm) { try { $p = $hhmm.Split(':'); [int]$p[0] * 60 + [int]$p[1] } catch { 0 } }

# Ergebnis: board | schwarz | signalaus | test | pause
function Soll {
    $z = Einstellungen
    $mf = Join-Path $root 'modus.txt'
    if (Test-Path $mf) {
        $m = (Get-Content $mf -TotalCount 1).Trim()
        if ($m -match '^(test|jetzt)\s+bis\s+(\d{4}-\d{2}-\d{2} \d{2}:\d{2})$') {
            if ((Get-Date) -lt [datetime]::ParseExact($Matches[2], 'yyyy-MM-dd HH:mm', $null)) { return $(if ($Matches[1] -eq 'test') { 'test' } else { 'board' }) }
            Remove-Item $mf -Force -ErrorAction SilentlyContinue
        } elseif ($m -eq 'pause') { return 'pause' }
    }
    $j = Get-Date
    $ruhetag = ($z['RUHETAGE'] -split '[,; ]+' | Where-Object { $_ } | ForEach-Object { $_.Trim() }) -contains $j.ToString('dd.MM.')
    $we = ($j.DayOfWeek -eq [DayOfWeek]::Saturday) -or ($j.DayOfWeek -eq [DayOfWeek]::Sunday)
    $an = Minuten $(if ($we) { $z['AN_SA_SO'] } else { $z['AN_MO_FR'] })
    $min = $j.Hour * 60 + $j.Minute
    if ((-not $ruhetag) -and $min -ge $an -and $min -lt (Minuten $z['AUS'])) { return 'board' }
    if ($z['AUS_MODUS'] -eq 'signal') { return 'signalaus' }
    return 'schwarz'
}

# ---------------- Browser ----------------
$BROWSER = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
$PROFILE_ROOT = Join-Path $root $(if ($Probe) { 'profil_probe' } else { 'profil' })

function Url($seite, $soll) {
    $b = Join-Path $root 'board'
    switch ($soll) {
        'board' { ([Uri](Join-Path $b "$seite.html")).AbsoluteUri + '?immer=1' }
        'test' { ([Uri](Join-Path $b 'rahmen.html')).AbsoluteUri + '?seite=' + $seite }
        default { ([Uri](Join-Path $b 'aus.html')).AbsoluteUri }
    }
}
function Prozesse($seite) {
    $p = Join-Path $PROFILE_ROOT $seite
    @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='msedge.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -and $_.CommandLine.Contains('--user-data-dir="' + $p + '"') })
}
function Haupt($seite) { Prozesse $seite | Where-Object { $_.CommandLine -notmatch '--type=' } | Select-Object -First 1 }
function Beende($seite) {
    Prozesse $seite | ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force -ErrorAction Stop } catch {} }
    Start-Sleep -Milliseconds 800
}
function Starte($seite, $url, $ziel) {
    if (-not $BROWSER) { Log 'FEHLER: weder Chrome noch Edge gefunden'; return }
    $p = Join-Path $PROFILE_ROOT $seite
    New-Item -ItemType Directory -Force -Path $p | Out-Null
    $pref = Join-Path $p 'Default\Preferences'
    if (Test-Path $pref) {   # nach Stromausfall keine "Wiederherstellen"-Leiste
        try {
            $t = [IO.File]::ReadAllText($pref)
            $t2 = $t -replace '"exit_type":"[A-Za-z]+"', '"exit_type":"Normal"' -replace '"exited_cleanly":false', '"exited_cleanly":true'
            if ($t2 -ne $t) { [IO.File]::WriteAllText($pref, $t2) }
        } catch {}
    }
    if ($Probe) { $x = $ziel[0]; $y = $ziel[1]; $w = $ziel[2]; $h = $ziel[3] }
    else { $x = $ziel[0] + 40; $y = $ziel[1] + 40; $w = [Math]::Min(1280, $ziel[2] - 80); $h = [Math]::Min(720, $ziel[3] - 80) }
    $a = @(
        "--user-data-dir=`"$p`"", "--window-position=$x,$y", "--window-size=$w,$h",
        '--force-device-scale-factor=1', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-zero-copy',
        '--no-first-run', '--no-default-browser-check', '--disable-translate',
        '--disable-features=Translate,TranslateUI,MediaRouter,GlobalMediaControls,HardwareMediaKeyHandling',
        '--noerrdialogs', '--disable-infobars', '--disable-session-crashed-bubble', '--hide-crash-restore-bubble',
        '--autoplay-policy=no-user-gesture-required', '--mute-audio',
        '--allow-file-access-from-files', '--disable-pinch', '--overscroll-history-navigation=0',
        '--password-store=basic', '--disable-sync', '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'
    )
    if (-not $Probe) { $a += '--kiosk'; if ($BROWSER -like '*msedge.exe') { $a += '--edge-kiosk-type=fullscreen' } }
    $a += "`"$url`""
    Start-Process -FilePath $BROWSER -ArgumentList $a
    Log ("$seite gestartet: " + ($url -replace '^.*/', '') + ' auf ' + ($ziel[0..3] -join ','))
}

# ---------------- Pruefung ----------------
$fehlLage = @{}; $letzterSoll = ''; $letzteMon = ''; $aufVersucht = $false
# Fernseher auf die Aufloesung aus zeiten.txt stellen (AUFLOESUNG=1280x720, Standard; AUFLOESUNG=aus laesst Windows wie es ist).
# Nur EIN Versuch je Start: jedes Umschalten macht alle Fernseher kurz schwarz (HDMI-Meldung).
function Aufloesung {
    if ($Probe) { return }
    $e = Einstellungen; $a = [string]$e['AUFLOESUNG']
    $m = [regex]::Match($a, '^\s*(\d{3,4})\s*x\s*(\d{3,4})\s*$')
    if (-not $m.Success) { return }
    if ($script:aufVersucht) { return }
    $script:aufVersucht = $true
    try { $t = [RBW]::Aufloesung([int]$m.Groups[1].Value, [int]$m.Groups[2].Value); if ($t) { Log ('Aufloesung gesetzt: ' + $t); Start-Sleep -Seconds 3 } }
    catch { Log ('Aufloesung FEHLER: ' + $_.Exception.Message) }
}
function Pruefe {
    $soll = Soll
    if ($soll -ne $script:letzterSoll) { Log "Modus: $soll"; }
    if ($soll -eq 'pause' -or $soll -eq 'signalaus') {
        foreach ($s in $SEITEN) { if (Haupt $s) { Beende $s } }
        if ($soll -eq 'signalaus' -and $script:letzterSoll -ne 'signalaus' -and -not $Probe) { [RBW]::SignalAus(); Log 'Signal aus' }
        $script:letzterSoll = $soll; return
    }
    if ($script:letzterSoll -eq 'signalaus' -and -not $Probe) { [RBW]::SignalAn() }
    $script:letzterSoll = $soll

    Aufloesung
    $mon = [RBW]::Monitore()
    if ($Probe) {
        $m0 = $mon[0]; $pw = [int](($m0[2] - 40) / 3); $ph = [int]($pw * 9 / 16)
        $ziele = @(0, 1, 2) | ForEach-Object { , @(($m0[0] + 10 + $_ * ($pw + 10)), ($m0[1] + 60), $pw, $ph) }
    } else {
        $text = ($mon | ForEach-Object { '{0}x{1} bei {2},{3} {4}%' -f $_[2], $_[3], $_[0], $_[1], [int]($_[4] * 100 / 96) }) -join ' | '
        if ($text -ne $script:letzteMon) {
            Log ("Bildschirme: " + $mon.Count + ' -> ' + $text)
            if ($mon.Count -lt 3) { Log 'WARNUNG: weniger als 3 Bildschirme (Fernseher aus oder Kabel?)' }
            foreach ($m in $mon) {
                if ($m[2] * 9 -ne $m[3] * 16) { Log ('WARNUNG: Bildschirm bei ' + $m[0] + ' ist nicht 16:9 (' + $m[2] + 'x' + $m[3] + '), Board bekommt schwarze Raender') }
            }
            $script:letzteMon = $text
        }
        $ziele = @(0, 1, 2) | ForEach-Object { , ($mon[[Math]::Min($_, $mon.Count - 1)]) }
    }

    for ($i = 0; $i -lt 3; $i++) {
        $s = $SEITEN[$i]; $ziel = $ziele[$i]; $url = Url $s $soll
        $hp = Haupt $s
        if (-not $hp) { Starte $s $url $ziel; $script:fehlLage[$s] = 0; continue }
        if (-not $hp.CommandLine.Contains($url)) { Beende $s; Starte $s $url $ziel; $script:fehlLage[$s] = 0; continue }
        if ($mon.Count -lt 3 -and -not $Probe) { continue }   # bei fehlendem Fernseher nichts verschieben
        if ($hp.CreationDate -and ((Get-Date) - $hp.CreationDate).TotalSeconds -lt 20) { continue }   # Vollbild baut sich noch auf
        $f = [RBW]::Fenster([int]$hp.ProcessId)
        if (-not $f) { continue }                             # Fenster entsteht gerade
        $cx = $f[1] + $f[3] / 2; $cy = $f[2] + $f[4] / 2
        $drin = ($cx -ge $ziel[0]) -and ($cx -lt $ziel[0] + $ziel[2]) -and ($cy -ge $ziel[1]) -and ($cy -lt $ziel[1] + $ziel[3])
        $voll = $Probe -or (($f[3] -ge $ziel[2] * 0.95) -and ($f[4] -ge $ziel[3] * 0.95))
        if ($drin -and $voll) { $script:fehlLage[$s] = 0; continue }
        $n = [int]$script:fehlLage[$s] + 1; $script:fehlLage[$s] = $n
        if ($n -eq 1) {
            Log ("$s liegt falsch (" + ($f[1..4] -join ',') + '), setze auf ' + ($ziel[0..3] -join ','))
            [RBW]::Setze($f[0], $ziel[0], $ziel[1], $ziel[2], $ziel[3])
        } elseif ($n -ge 3) {
            Log "$s liegt weiter falsch, starte neu"
            Beende $s; Starte $s $url $ziel; $script:fehlLage[$s] = 0
        }
    }
}

# ---------------- Wachhalten und Lebenszeichen (05.12.2026) ----------------
# Windows darf nie in Ruhemodus/Standby gehen (sonst Sperrbildschirm, keine Updates, kein Nachtlauf).
# Wirkt solange der Waechter laeuft, ohne Adminrechte. Bildschirm wird nur zur Boardzeit wach gehalten.
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class RBWach {
    [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint f);
    public static void Halte(bool bildschirm) { SetThreadExecutionState(0x80000000u | 0x1u | (bildschirm ? 0x2u : 0u)); }
}
'@
$PULS = 'https://iylqztdxybyegqlnvegp.supabase.co/functions/v1/board/puls'
$pulsZuletzt = [datetime]::MinValue
function Puls {
    if ($Probe) { return }
    if (((Get-Date) - $script:pulsZuletzt).TotalMinutes -lt 10) { return }
    $script:pulsZuletzt = Get-Date
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $v = ''; try { $v = (Get-Content (Join-Path $root 'stand.json') -Raw | ConvertFrom-Json).version } catch {}
        $u = $PULS + '?modus=' + $script:letzterSoll + '&bs=' + @([RBW]::Monitore()).Count + '&v=' + [Uri]::EscapeDataString([string]$v)
        $rq = [Net.HttpWebRequest]::Create($u); $rq.Timeout = 8000; $rq.ReadWriteTimeout = 8000
        $rs = $rq.GetResponse(); $rs.Close()
    } catch {}
}

# ---------------- Alle 10 Minuten nach einer neuen Fassung fragen (GitHub), eigener Prozess ----------------
$frageZuletzt = Get-Date
function Frage {
    if ($Probe -or $Einmal) { return }
    if (((Get-Date) - $script:frageZuletzt).TotalMinutes -lt 10) { return }
    $script:frageZuletzt = Get-Date
    $a = Join-Path $root 'aktualisieren.ps1'
    if (-not (Test-Path $a)) { return }
    Start-Process powershell.exe -WindowStyle Hidden -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $a + '" -Schnell')
}

Log ('Waechter gestartet' + $(if ($Probe) { ' (Probe)' } else { '' }) + ', Browser: ' + $(if ($BROWSER) { Split-Path $BROWSER -Leaf } else { 'keiner' }))
do {
    try { Pruefe } catch { Log ('FEHLER: ' + $_.Exception.Message) }
    try { if (-not $Probe) { [RBWach]::Halte($script:letzterSoll -eq 'board' -or $script:letzterSoll -eq 'test') } } catch {}
    try { Puls } catch {}
    try { Frage } catch {}
    if ($Einmal) { break }
    Start-Sleep -Seconds 20
} while ($true)
