# Randy's Board - Selbst-Aktualisierung. Laeuft taeglich 03:00 und bei Anmeldung (Aufgabe RandysBoard\Aktualisieren).
# Holt stand.json von der Board-Quelle (Supabase-Funktion board). Jede Datei kommt von der dort genannten Adresse
# (Google Drive, Ordner Board-Stand) oder aus der Funktion selbst. Ist die Fassung neuer als die
# lokale, werden die aufgefuehrten Dateien geladen, per SHA-256 geprueft, eingesetzt und das Board neu gestartet.
# Kein Eingriff noetig. Protokoll: board.log. Aufruf mit -Jetzt prueft sofort (sonst zufaellige Wartezeit bis 5 min).
# -Schnell (Aufgabe RandysBoard\Schnellpruefung, alle 10 Minuten, unsichtbar ueber schnell.vbs): fragt nur nach einer neuen
# Fassung, ohne Wartezeit und ohne Absicherung. So ist ein neuer Stand am selben Tag auf dem Board, nicht erst am naechsten Morgen.
param([switch]$Jetzt, [switch]$Schnell)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BASIS = 'https://iylqztdxybyegqlnvegp.supabase.co/functions/v1/board/'
# Zuerst direkt bei GitHub fragen, die Supabase-Funktion nur, wenn GitHub nicht antwortet
$GITHUB = 'https://raw.githubusercontent.com/SickoSeb/randys-live/main/board-stand/stand.json'
$log = Join-Path $root 'board.log'
function Log($t) { try { Add-Content -Path $log -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  Update: ' + $t) } catch {} }
function Sha($p) { (Get-FileHash -Algorithm SHA256 -Path $p).Hash.ToLower() }
# ---- Absicherung (05.12.2026), laeuft bei jedem Aufruf, ohne Adminrechte ----
# PC darf nie schlafen oder sperren; kein Neustart mehr in der Nacht (danach haengt er sonst evtl. am Anmeldebildschirm),
# statt dessen nur die Board-Fenster frisch starten; neuer Waechter wird sofort aktiv.
function Haertung {
    try {
        foreach ($a in @('standby-timeout-ac 0', 'standby-timeout-dc 0', 'hibernate-timeout-ac 0', 'hibernate-timeout-dc 0', 'monitor-timeout-ac 0', 'monitor-timeout-dc 0')) {
            Start-Process powercfg.exe -ArgumentList ('/change ' + $a) -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue
        }
        Start-Process powercfg.exe -ArgumentList '/SETACVALUEINDEX SCHEME_CURRENT SUB_NONE CONSOLELOCK 0' -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue
        Start-Process powercfg.exe -ArgumentList '/SETDCVALUEINDEX SCHEME_CURRENT SUB_NONE CONSOLELOCK 0' -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue
        Start-Process powercfg.exe -ArgumentList '/SETACTIVE SCHEME_CURRENT' -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue
        Set-ItemProperty 'HKCU:\Control Panel\Desktop' -Name ScreenSaveActive -Value '0' -ErrorAction SilentlyContinue
        Set-ItemProperty 'HKCU:\Control Panel\Desktop' -Name ScreenSaverIsSecure -Value '0' -ErrorAction SilentlyContinue
    } catch { Log ('Absicherung Energie FEHLER: ' + $_.Exception.Message) }
    try {
        & schtasks.exe /query /tn 'RandysBoard\Nachtneustart' 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) {
            $ps = 'Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like ''*RandysBoard\profil*'' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }'
            $enc = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($ps))
            & schtasks.exe /create /f /tn 'RandysBoard\Nachtauffrischen' /sc daily /st 03:30 /tr ('powershell.exe -NoProfile -WindowStyle Hidden -EncodedCommand ' + $enc) 2>$null | Out-Null
            if ($LASTEXITCODE -eq 0) {
                & schtasks.exe /delete /f /tn 'RandysBoard\Nachtneustart' 2>$null | Out-Null
                Log 'Nachtneustart ersetzt durch Nachtauffrischen (03:30 nur Board-Fenster neu, kein Windows-Neustart)'
            }
        }
    } catch { Log ('Absicherung Aufgaben FEHLER: ' + $_.Exception.Message) }
    try {
        $v = Join-Path $root 'schnell.vbs'
        if ((Test-Path $v) -and ($v -notmatch ' ')) {
            & schtasks.exe /query /tn 'RandysBoard\Schnellpruefung' 2>$null | Out-Null
            if ($LASTEXITCODE -ne 0) {
                & schtasks.exe /create /f /tn 'RandysBoard\Schnellpruefung' /sc minute /mo 10 /tr ('wscript.exe ' + $v) 2>$null | Out-Null
                if ($LASTEXITCODE -eq 0) { Log 'Schnellpruefung eingerichtet (alle 10 Minuten nach einer neuen Fassung fragen)' }
            }
        }
    } catch { Log ('Absicherung Schnellpruefung FEHLER: ' + $_.Exception.Message) }
    try {
        $w = Join-Path $root 'waechter.ps1'
        if (Test-Path $w) {
            $stand = (Get-Item $w).LastWriteTime
            $laeuft = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
                Where-Object { $_.CommandLine -and $_.CommandLine -like '*waechter.ps1*' -and $_.CommandLine -notmatch '-(Probe|Einmal)' })
            $alt = @($laeuft | Where-Object { $_.CreationDate -and $_.CreationDate -lt $stand })
            if ($alt.Count -gt 0 -or $laeuft.Count -eq 0) {
                $alt | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
                Start-Sleep -Seconds 2
                Start-Process powershell.exe -WindowStyle Hidden -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $w + '"')
                Log ('Waechter ' + $(if ($alt.Count -gt 0) { 'auf neuen Stand neu gestartet' } else { 'lief nicht, gestartet' }))
            }
        }
    } catch { Log ('Absicherung Waechter FEHLER: ' + $_.Exception.Message) }
}
if (-not $Jetzt -and -not $Schnell) { Start-Sleep -Seconds (Get-Random -Minimum 5 -Maximum 300) }
if (-not $Schnell) { Haertung }
$sperrDatei = Join-Path $root 'update.lock'
$habeSperre = $false
try {
    $standDatei = Join-Path $root 'stand.json'
    $lokal = if (Test-Path $standDatei) { (Get-Content $standDatei -Raw | ConvertFrom-Json).version } else { '' }
    $marke = '?_=' + [DateTimeOffset]::Now.ToUnixTimeSeconds()
    $neu = $null
    try { $neu = Invoke-RestMethod -Uri ($GITHUB + $marke) -TimeoutSec 30 } catch {}
    if (-not $neu.version) { $neu = Invoke-RestMethod -Uri ($BASIS + 'stand.json' + $marke) -TimeoutSec 30 }
    if (-not $neu.version) { Log 'stand.json ohne version'; exit 0 }
    if ($neu.version -eq $lokal) { exit 0 }
    # nur eine Aktualisierung gleichzeitig (Nachtlauf und Schnellpruefung koennen zusammentreffen); eine Sperre aelter als 60 min gilt nicht mehr
    if ((Test-Path $sperrDatei) -and ((Get-Date) - (Get-Item $sperrDatei).LastWriteTime).TotalMinutes -lt 60) { exit 0 }
    Set-Content -Path $sperrDatei -Value (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
    $habeSperre = $true
    Log ("neue Fassung " + $neu.version + " (lokal: " + $(if ($lokal) { $lokal } else { 'keine' }) + ")")
    $tmp = Join-Path $root ('update_' + $neu.version)
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    New-Item -ItemType Directory -Force -Path $tmp | Out-Null
    $geladen = @()
    foreach ($f in $neu.dateien) {
        $ziel = Join-Path $tmp $f.pfad
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $ziel) | Out-Null
        $quelle = if ($f.url) { [string]$f.url } else { $BASIS + 'dateien/' + $neu.version + '/' + $f.pfad }
        Invoke-WebRequest -Uri $quelle -OutFile $ziel -TimeoutSec 600
        if ((Sha $ziel) -ne $f.sha256.ToLower()) { throw ('Pruefsumme falsch: ' + $f.pfad) }
        $geladen += $f.pfad
    }
    Log ($geladen.Count.ToString() + ' Dateien geladen und geprueft')
    # einsetzen: Pfade mit "board/" gehen in den Board-Ordner, alles andere neben den Waechter (z. B. zeiten.txt)
    foreach ($p in $geladen) {
        $von = Join-Path $tmp $p
        $nach = Join-Path $root $p
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $nach) | Out-Null
        Copy-Item $von $nach -Force
    }
    Set-Content -Path $standDatei -Value ($neu | ConvertTo-Json -Depth 5)
    Remove-Item $tmp -Recurse -Force
    # Board-Fenster beenden, der Waechter oeffnet sie binnen 20 s mit dem neuen Stand
    Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*RandysBoard\profil*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Log ('Fassung ' + $neu.version + ' eingesetzt, Board neu gestartet')
    if ($geladen -contains 'waechter.ps1' -or $geladen -contains 'aktualisieren.ps1') { Haertung }
} catch {
    # die Schnellpruefung meldet nur Fehler einer begonnenen Aktualisierung (sonst stuende bei Netzausfall alle 10 Minuten eine Zeile im Protokoll)
    if ($habeSperre -or -not $Schnell) { Log ('FEHLER: ' + $_.Exception.Message) }
} finally {
    if ($habeSperre) { Remove-Item $sperrDatei -Force -ErrorAction SilentlyContinue }
}
