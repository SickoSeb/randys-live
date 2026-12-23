' Randy's Board - fragt unsichtbar nach einer neuen Fassung (kein Konsolenfenster auf den Fernsehern)
Set fso = CreateObject("Scripting.FileSystemObject")
ordner = fso.GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & ordner & "\aktualisieren.ps1"" -Schnell", 0, False
