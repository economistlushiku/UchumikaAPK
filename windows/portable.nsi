; Uchumika Family App - portable Windows program (no installation). Built with: makensis -DVERSION=x.y.z portable.nsi
; It unpacks itself to a temporary folder each time it starts. The family's data stays online (Firebase) and in the browser profile.
Unicode true
!ifndef VERSION
  !define VERSION "0.0.0"
!endif
Name "Uchumika Family App"
OutFile "..\dist\Uchumika-Portable.exe"
RequestExecutionLevel user
SilentInstall silent
SetCompressor /SOLID lzma
Icon "stage\uchumika.ico"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Uchumika Family App (portable)"
VIAddVersionKey "FileDescription" "Uchumika Family App"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "JELFx - Eliya Lushiku"
VIAddVersionKey "LegalCopyright" "Eliya Lushiku"

Section
  InitPluginsDir
  SetOutPath "$PLUGINSDIR\node"
  File "stage\node\node.exe"
  SetOutPath "$PLUGINSDIR\app"
  File /r "stage\app\*.*"
  SetOutPath "$EXEDIR"
  nsExec::Exec '"$PLUGINSDIR\node\node.exe" "$PLUGINSDIR\app\launcher.js"'
SectionEnd
