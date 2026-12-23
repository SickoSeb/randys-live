' Startet ein PowerShell-Skript aus diesem Ordner unsichtbar (kein Fenster auf den Fernsehern). Aufruf: wscript still.vbs name.ps1 [Schalter]
Dim s, o, a
Set s = CreateObject("WScript.Shell")
Set o = CreateObject("Scripting.FileSystemObject")
a = ""
If WScript.Arguments.Count > 1 Then a = " " & WScript.Arguments(1)
s.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & o.GetParentFolderName(WScript.ScriptFullName) & "\" & WScript.Arguments(0) & """" & a, 0, False
