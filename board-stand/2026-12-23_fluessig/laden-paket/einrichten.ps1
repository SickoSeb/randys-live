# Randys Board Lindwedel - Laden-Rechner auf Dauerbetrieb und Selbst-Aktualisierung bringen (23.12.2026). Einmal ausfuehren.
#  1. Energie: nie schlafen, Prozessor nicht mehr auf 85 Prozent gebremst (hat Ruckeln verursacht)
#  2. Aufgaben: Waechter bei Anmeldung und alle 5 Minuten, Update bei Anmeldung und alle 15 Minuten
#  3. neueste Board-Fassung sofort laden
#  4. automatische Windows-Anmeldung (nur wenn sie noch fehlt)
#  5. Fernzugriff mit RustDesk (nur nach Rueckfrage)
param([switch]$Erhoeht, [string]$Ziel = 'C:\RandysBoard')
$ErrorActionPreference = 'Stop'
$hier = Split-Path -Parent $MyInvocation.MyCommand.Path
function Zeige($t, $f = 'White') { Write-Host $t -ForegroundColor $f }
function Log($t) { try { Add-Content -Path (Join-Path $Ziel 'board.log') -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  Einrichtung: ' + $t) } catch {} }

if (-not (Test-Path (Join-Path $Ziel 'board\links.html'))) {
    Zeige "$Ziel mit dem Board wurde auf diesem Rechner nicht gefunden." Red
    Zeige 'Ist das wirklich der Rechner, an dem die drei Fernseher haengen? Es wurde nichts geaendert.' Yellow
    exit 1
}
if (-not $Erhoeht) {
    Zeige 'Gleich fragt Windows nach Adminrechten: bitte mit JA bestaetigen.' Yellow
    try { Start-Process powershell.exe -Verb RunAs -Wait -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "' + $MyInvocation.MyCommand.Path + '" -Erhoeht') }
    catch { Zeige 'Ohne Adminrechte geht es nicht. Bitte noch einmal starten und JA klicken.' Red; exit 1 }
    # ab hier wieder als angemeldeter Benutzer
    $wl = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon'
    if ([string]$wl.AutoAdminLogon -ne '1') {
        Zeige 'Die automatische Windows-Anmeldung fehlt. Sie wird jetzt eingerichtet (Windows-Passwort noetig, keine PIN).' Yellow
        & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $hier 'anmeldung_reparieren.ps1')
    } else { Zeige '[OK] Automatische Windows-Anmeldung ist an' Green }
    Zeige 'Fertig. Das Board startet innerhalb einer Minute neu.' Cyan
    exit 0
}

try {
    # 1. Energie
    foreach ($a in 'standby-timeout-ac', 'hibernate-timeout-ac', 'monitor-timeout-ac') { & powercfg.exe /change $a 0 | Out-Null }
    & powercfg.exe /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMAX 100 | Out-Null
    & powercfg.exe /setactive SCHEME_CURRENT | Out-Null
    Zeige '[OK] Rechner schlaeft nie, volle Leistung' Green

    # 2. Dateien und Aufgaben (laufen als der angemeldete Benutzer, ohne Adminrechte)
    foreach ($f in 'aktualisieren.ps1', 'still.vbs') { Copy-Item (Join-Path $hier $f) (Join-Path $Ziel $f) -Force }
    $wer = (Get-CimInstance Win32_ComputerSystem).UserName
    if (-not $wer) { throw 'Kein angemeldeter Benutzer gefunden (Einrichtung bitte direkt am Rechner ausfuehren).' }
    $p = New-ScheduledTaskPrincipal -UserId $wer -LogonType Interactive -RunLevel Limited
    $s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew
    function Aufgabe($name, $skript, $minuten) {
        $akt = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('"' + (Join-Path $Ziel 'still.vbs') + '" ' + $skript)
        $tr = @(
            (New-ScheduledTaskTrigger -AtLogOn -User $wer),
            (New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes $minuten) -RepetitionDuration (New-TimeSpan -Days 3650))
        )
        Register-ScheduledTask -TaskPath '\RandysBoard\' -TaskName $name -Action $akt -Trigger $tr -Principal $p -Settings $s -Force | Out-Null
    }
    Aufgabe 'Dauerwache' 'waechter.ps1' 5
    Aufgabe 'Update laufend' 'aktualisieren.ps1 -Jetzt' 15
    foreach ($alt in 'Aktualisieren', 'Aktualisieren bei Start', 'Nachtneustart') { Unregister-ScheduledTask -TaskPath '\RandysBoard\' -TaskName $alt -Confirm:$false -ErrorAction SilentlyContinue }
    # nachts nur die Board-Fenster frisch starten (kein Windows-Neustart mehr)
    $enc = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes('Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like ''*RandysBoard\profil*'' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }'))
    $akt = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -WindowStyle Hidden -EncodedCommand ' + $enc)
    Register-ScheduledTask -TaskPath '\RandysBoard\' -TaskName 'Nachtauffrischen' -Action $akt -Trigger (New-ScheduledTaskTrigger -Daily -At '03:30') -Principal $p -Settings $s -Force | Out-Null
    Zeige '[OK] Selbststart, Dauerwache und laufende Updates eingerichtet' Green

    # 3. neueste Fassung sofort
    Zeige 'Lade die neueste Board-Fassung ...'
    # ueber die Aufgabe, damit alles ohne Adminrechte laeuft (sonst koennen spaetere Updates die Fenster nicht neu starten)
    Start-ScheduledTask -TaskPath '\RandysBoard\' -TaskName 'Update laufend'
    $v = ''
    for ($i = 0; $i -lt 60 -and $v -lt '2026-12-23'; $i++) {
        Start-Sleep -Seconds 3
        try { $v = [string](Get-Content (Join-Path $Ziel 'stand.json') -Raw | ConvertFrom-Json).version } catch {}
    }
    if ($v -ge '2026-12-23') { Zeige ("[OK] Installierte Fassung: " + $v) Green } else { Zeige '[!] Update nicht geladen. Internet pruefen; der naechste Versuch laeuft in 15 Minuten von selbst.' Red }
    Start-ScheduledTask -TaskPath '\RandysBoard\' -TaskName 'Dauerwache'
    Log ("Dauerbetrieb eingerichtet, Fassung " + $v)
} catch {
    Log ('FEHLER: ' + $_.Exception.Message)
    Zeige ('FEHLER: ' + $_.Exception.Message) Red
    Read-Host 'Bitte ein Foto von diesem Fenster machen, dann Enter'
    exit 1
}

# 5. Fernzugriff
try {
    $rd = Join-Path $env:ProgramFiles 'RustDesk\rustdesk.exe'
    $ja = Read-Host 'Fernzugriff (RustDesk) auf diesem Rechner einrichten? (J/N)'
    if ($ja -match '^[jJyY]') {
        if (-not (Test-Path $rd)) { & winget.exe install --id RustDesk.RustDesk -e --silent --accept-package-agreements --accept-source-agreements }
        for ($i = 0; $i -lt 20 -and -not (Test-Path $rd); $i++) { Start-Sleep -Seconds 2 }
        if (-not (Test-Path $rd)) { throw 'RustDesk wurde nicht installiert' }
        Start-Process $rd -ArgumentList '--install-service' -Wait
        Start-Sleep -Seconds 5
        do {
            $sec = Read-Host 'Eigenes Zugriffs-Passwort festlegen (mindestens 12 Zeichen, nur Buchstaben und Ziffern)' -AsSecureString
            $pw = (New-Object Net.NetworkCredential('', $sec)).Password
        } until ($pw -match '^[A-Za-z0-9]{12,}$')
        & $rd --password $pw | Out-Null; $pw = $null
        $id = (& $rd --get-id | Out-String).Trim()
        Zeige ('[OK] Fernzugriff an. RustDesk-ID dieses Rechners: ' + $id) Green
        Zeige 'ID notieren. Auf dem Server RustDesk oeffnen, ID eingeben, Passwort eingeben.' Cyan
        Log 'Fernzugriff RustDesk eingerichtet'
    }
} catch { Log ('Fernzugriff FEHLER: ' + $_.Exception.Message); Zeige ('Fernzugriff nicht fertig: ' + $_.Exception.Message + '. Das Board laeuft trotzdem.') Yellow }
Read-Host 'Enter zum Schliessen'
