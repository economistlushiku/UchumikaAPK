; Uchumika Family App - Windows installer (NSIS), built on Linux with: makensis -DVERSION=x.y.z installer.nsi
Unicode true
!define APPNAME "Uchumika Family App"
!ifndef VERSION
  !define VERSION "0.0.0"
!endif
Name "Uchumika Family App"
OutFile "..\dist\Uchumika-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Uchumika"
SetCompressor /SOLID lzma
Icon "stage\uchumika.ico"
UninstallIcon "stage\uchumika.ico"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Uchumika Family App"
VIAddVersionKey "FileDescription" "Uchumika Family App installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "JELFx - Eliya Lushiku"
VIAddVersionKey "LegalCopyright" "Eliya Lushiku"
!include "MUI2.nsh"
!define MUI_ICON "stage\uchumika.ico"
!define MUI_UNICON "stage\uchumika.ico"
!define MUI_COMPONENTSPAGE_NODESC
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION StartApp
!define MUI_FINISHPAGE_RUN_TEXT "Start Uchumika Family App now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function StartApp
  ExecShell "" "$DESKTOP\${APPNAME}.lnk"
FunctionEnd

Section "Uchumika Family App" SecMain
  SectionIn RO
  ; close an older copy that is still running from this folder, so its files can be replaced
  nsExec::Exec `powershell -NoProfile -WindowStyle Hidden -Command "Get-Process node -ErrorAction SilentlyContinue | Where-Object { $$_.Path -like '$INSTDIR*' } | Stop-Process -Force"`
  Sleep 500
  SetOutPath "$INSTDIR"
  File "stage\uchumika.ico"
  SetOutPath "$INSTDIR\node"
  File "stage\node\node.exe"
  RMDir /r "$INSTDIR\app"
  SetOutPath "$INSTDIR\app"
  File /r "stage\app\*.*"
  SetOutPath "$INSTDIR"
  ; shortcuts of versions before 2.8.1 were called just "Uchumika"
  Delete "$DESKTOP\Uchumika.lnk"
  RMDir /r "$SMPROGRAMS\Uchumika"
  Delete "$SMSTARTUP\Uchumika next activities.lnk"
  CreateDirectory "$SMPROGRAMS\${APPNAME}"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\${APPNAME}.lnk" "$SYSDIR\wscript.exe" '"$INSTDIR\app\start.vbs"' "$INSTDIR\uchumika.ico" 0
  CreateShortcut "$SMPROGRAMS\${APPNAME}\Uninstall ${APPNAME}.lnk" "$INSTDIR\uninstall.exe"
  CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$SYSDIR\wscript.exe" '"$INSTDIR\app\start.vbs"' "$INSTDIR\uchumika.ico" 0
  WriteUninstaller "$INSTDIR\uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaFamily" "DisplayName" "Uchumika Family App"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaFamily" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaFamily" "Publisher" "JELFx - Eliya Lushiku"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaFamily" "DisplayIcon" "$INSTDIR\uchumika.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaFamily" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaFamily" "NoModify" 1
SectionEnd

Section "Start with Windows (tray icon, next activities and reminders)" SecStart
  CreateShortcut "$SMSTARTUP\${APPNAME} - next activities.lnk" "$SYSDIR\wscript.exe" '"$INSTDIR\app\start.vbs" --panel' "$INSTDIR\uchumika.ico" 0
SectionEnd

Section "Uninstall"
  nsExec::Exec `powershell -NoProfile -WindowStyle Hidden -Command "Get-Process node -ErrorAction SilentlyContinue | Where-Object { $$_.Path -like '$INSTDIR*' } | Stop-Process -Force"`
  Delete "$DESKTOP\${APPNAME}.lnk"
  Delete "$SMSTARTUP\Uchumika next activities.lnk"
  Delete "$SMSTARTUP\${APPNAME} - next activities.lnk"
  RMDir /r "$SMPROGRAMS\${APPNAME}"
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\node"
  Delete "$INSTDIR\uchumika.ico"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\UchumikaFamily"
SectionEnd
