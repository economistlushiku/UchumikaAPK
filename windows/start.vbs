' Starts Uchumika without a black console window. The tray icon (bottom right, near the clock) has Open and Quit.
Set sh = CreateObject("WScript.Shell")
d = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
a = ""
If WScript.Arguments.Count > 0 Then a = " " & WScript.Arguments(0)
sh.Run """" & d & "\..\node\node.exe"" """ & d & "\launcher.js""" & a, 0, False
