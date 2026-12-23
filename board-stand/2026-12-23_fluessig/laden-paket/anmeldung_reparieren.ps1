# Randy's Board - Automatische Anmeldung reparieren und absichern (einmalig, braucht Adminrechte).
# Ursache 05.12.2026: Nach dem Nachtneustart blieb der PC am Windows-Sperrbildschirm stehen, das Board startete nicht.
# Dieses Skript:
#   1. richtet die automatische Anmeldung neu ein (Passwort sicher im Windows-Geheimspeicher, nicht im Klartext)
#   2. entfernt Zaehler/Klartext-Reste, die die Anmeldung nach einigen Neustarts abschalten
#   3. erlaubt die Anmeldung mit Passwort, auch wenn Windows "nur Windows Hello" erzwingt
#   4. schaltet Bildschirmsperre, Sperre nach Standby und Sperre durch Bildschirmschoner ab
#   5. Windows-Update: keine Neustarts waehrend der Oeffnungszeit, nach Update-Neustart automatisch anmelden
# Protokoll: C:\RandysBoard\board.log
param([string]$Benutzer = '', [string]$Konto = '', [switch]$Erhoeht)
$ErrorActionPreference = 'Stop'

$log = 'C:\RandysBoard\board.log'
function Log($t) { try { Add-Content -Path $log -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  Anmeldung: ' + $t) } catch {} }
function Zeige($t, $farbe = 'White') { Write-Host $t -ForegroundColor $farbe }

# ---------- Teil 1: als angemeldeter Benutzer (ohne Adminrechte) ----------
if (-not $Erhoeht) {
    $Benutzer = $env:USERNAME
    # Microsoft-Konto? Dann steht die Mailadresse hier
    $Konto = ''
    try { $Konto = (Get-ChildItem 'HKCU:\Software\Microsoft\IdentityCRL\UserExtendedProperties' -ErrorAction Stop | Select-Object -First 1).PSChildName } catch {}
    # Sperren im Benutzerprofil abschalten
    $d = 'HKCU:\Control Panel\Desktop'
    Set-ItemProperty $d -Name ScreenSaveActive -Value '0' -ErrorAction SilentlyContinue
    Set-ItemProperty $d -Name ScreenSaverIsSecure -Value '0' -ErrorAction SilentlyContinue
    New-Item 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Winlogon' -Force -ErrorAction SilentlyContinue | Out-Null
    Set-ItemProperty 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Winlogon' -Name EnableGoodbye -Value 0 -Type DWord -ErrorAction SilentlyContinue
    $arg = '-NoProfile -ExecutionPolicy Bypass -File "' + $MyInvocation.MyCommand.Path + '" -Erhoeht -Benutzer "' + $Benutzer + '" -Konto "' + $Konto + '"'
    Zeige 'Gleich kommt die Windows-Frage nach Adminrechten: mit JA bestaetigen.' Yellow
    try { Start-Process powershell.exe -Verb RunAs -Wait -ArgumentList $arg }
    catch { Zeige 'Ohne Adminrechte geht es nicht. Bitte erneut starten und JA klicken.' Red; Read-Host 'Enter zum Schliessen'; exit 1 }
    exit 0
}

# ---------- Teil 2: mit Adminrechten ----------
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class RBLsa {
    [StructLayout(LayoutKind.Sequential)] struct LSA_UNICODE_STRING { public ushort Length; public ushort MaximumLength; public IntPtr Buffer; }
    [StructLayout(LayoutKind.Sequential)] struct LSA_OBJECT_ATTRIBUTES { public int Length; public IntPtr RootDirectory; public IntPtr ObjectName; public uint Attributes; public IntPtr SecurityDescriptor; public IntPtr SecurityQualityOfService; }
    [DllImport("advapi32.dll")] static extern uint LsaOpenPolicy(IntPtr sys, ref LSA_OBJECT_ATTRIBUTES oa, uint access, out IntPtr h);
    [DllImport("advapi32.dll")] static extern uint LsaStorePrivateData(IntPtr h, ref LSA_UNICODE_STRING key, ref LSA_UNICODE_STRING data);
    [DllImport("advapi32.dll")] static extern uint LsaClose(IntPtr h);
    [DllImport("advapi32.dll")] static extern int LsaNtStatusToWinError(uint s);
    static LSA_UNICODE_STRING S(string s) {
        var u = new LSA_UNICODE_STRING(); u.Buffer = Marshal.StringToHGlobalUni(s);
        u.Length = (ushort)(s.Length * 2); u.MaximumLength = (ushort)(s.Length * 2 + 2); return u;
    }
    // speichert das Passwort dort, wo Windows es fuer die automatische Anmeldung liest (wie Sysinternals Autologon)
    public static int Speichere(string wert) {
        var oa = new LSA_OBJECT_ATTRIBUTES(); oa.Length = Marshal.SizeOf(typeof(LSA_OBJECT_ATTRIBUTES));
        IntPtr h; uint st = LsaOpenPolicy(IntPtr.Zero, ref oa, 0x000F0FFF, out h);
        if (st != 0) return LsaNtStatusToWinError(st);
        var k = S("DefaultPassword"); var d = S(wert);
        try { st = LsaStorePrivateData(h, ref k, ref d); }
        finally { LsaClose(h); Marshal.ZeroFreeGlobalAllocUnicode(d.Buffer); Marshal.FreeHGlobal(k.Buffer); }
        return LsaNtStatusToWinError(st);
    }
}
'@

try {
    Zeige ''
    Zeige "Randy's Board - automatische Anmeldung reparieren" Cyan
    Zeige '------------------------------------------------'
    $lu = Get-LocalUser -Name $Benutzer -ErrorAction SilentlyContinue
    $msKonto = ($lu -and [string]$lu.PrincipalSource -eq 'MicrosoftAccount' -and $Konto)
    if ($msKonto) { $anmeldeName = $Konto; $domaene = 'MicrosoftAccount'; Zeige ("Konto: Microsoft-Konto " + $Konto) }
    else { $anmeldeName = $Benutzer; $domaene = $env:COMPUTERNAME; Zeige ("Konto: " + $Benutzer + " (lokal)") }

    # Passwort abfragen und (bei lokalem Konto) pruefen
    Add-Type -AssemblyName System.DirectoryServices.AccountManagement
    $pw = $null
    for ($i = 1; $i -le 3; $i++) {
        $sec = Read-Host ('Windows-Passwort fuer ' + $anmeldeName + ' eingeben (KEINE PIN; kein Passwort = nur Enter)') -AsSecureString
        $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
        try { $kandidat = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
        if ($msKonto) { $pw = $kandidat; break }   # Microsoft-Konto laesst sich hier nicht vorab pruefen
        $ctx = New-Object System.DirectoryServices.AccountManagement.PrincipalContext('Machine')
        if ($ctx.ValidateCredentials($Benutzer, $kandidat)) { $pw = $kandidat; break }
        Zeige 'Passwort stimmt nicht. Bitte nochmal.' Red
    }
    if ($null -eq $pw) { throw 'Passwort dreimal falsch, nichts geaendert.' }

    # 1. automatische Anmeldung
    $wl = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon'
    Set-ItemProperty $wl -Name AutoAdminLogon -Value '1'
    Set-ItemProperty $wl -Name DefaultUserName -Value $anmeldeName
    Set-ItemProperty $wl -Name DefaultDomainName -Value $domaene
    # 2. Reste entfernen: Zaehler schaltet die Anmeldung nach X Starts ab, Klartext-Passwort hat Vorrang vor dem Geheimspeicher
    foreach ($n in 'AutoLogonCount', 'DefaultPassword', 'AutoLogonChecked') { Remove-ItemProperty $wl -Name $n -ErrorAction SilentlyContinue }
    $rc = [RBLsa]::Speichere($pw); $pw = $null
    if ($rc -ne 0) { throw ('Passwort konnte nicht gespeichert werden (Fehler ' + $rc + ')') }
    Zeige '[OK] Automatische Anmeldung eingerichtet' Green

    # 3. Anmeldung mit Passwort zulassen (Windows 11 "nur Windows Hello" verhindert sonst die automatische Anmeldung)
    $pl = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\PasswordLess\Device'
    New-Item $pl -Force | Out-Null
    Set-ItemProperty $pl -Name DevicePasswordLessBuildVersion -Value 0 -Type DWord
    Zeige '[OK] Passwort-Anmeldung zugelassen' Green

    # 4. Sperren abschalten
    $sys = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System'
    Set-ItemProperty $sys -Name InactivityTimeoutSecs -Value 0 -Type DWord
    Set-ItemProperty $sys -Name DisableAutomaticRestartSignOn -Value 0 -Type DWord   # nach Update-Neustart selbst anmelden
    $pers = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\Personalization'
    New-Item $pers -Force | Out-Null
    Set-ItemProperty $pers -Name NoLockScreen -Value 1 -Type DWord
    & powercfg.exe /SETACVALUEINDEX SCHEME_CURRENT SUB_NONE CONSOLELOCK 0 2>$null | Out-Null
    & powercfg.exe /SETACTIVE SCHEME_CURRENT 2>$null | Out-Null
    Zeige '[OK] Bildschirmsperre aus' Green

    # 5. Windows-Update: nicht waehrend der Oeffnungszeit neu starten
    $ux = 'HKLM:\SOFTWARE\Microsoft\WindowsUpdate\UX\Settings'
    New-Item $ux -Force | Out-Null
    Set-ItemProperty $ux -Name SmartActiveHoursState -Value 0 -Type DWord
    Set-ItemProperty $ux -Name ActiveHoursStart -Value 6 -Type DWord
    Set-ItemProperty $ux -Name ActiveHoursEnd -Value 23 -Type DWord
    $au = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU'
    New-Item $au -Force | Out-Null
    Set-ItemProperty $au -Name NoAutoRebootWithLoggedOnUsers -Value 1 -Type DWord
    Zeige '[OK] Keine Update-Neustarts zwischen 6 und 23 Uhr' Green

    Log ('automatische Anmeldung neu eingerichtet fuer ' + $domaene + '\' + $anmeldeName + ', Sperren aus, Update-Zeiten 6-23')
    Zeige ''
    Zeige 'Fertig. Test: PC jetzt neu starten. Er muss ohne Eingabe bis zum Board durchlaufen.' Cyan
    $a = Read-Host 'Jetzt zum Test neu starten? (J/N)'
    if ($a -match '^[jJyY]') { Log 'Testneustart'; & shutdown.exe /r /t 5 /c "Randys Board: Test der automatischen Anmeldung" }
} catch {
    Log ('FEHLER: ' + $_.Exception.Message)
    Zeige ('FEHLER: ' + $_.Exception.Message) Red
    Read-Host 'Enter zum Schliessen'
    exit 1
}
