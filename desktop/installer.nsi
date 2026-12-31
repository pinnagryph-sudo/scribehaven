; The Windows installer. For the person who runs it only, so Windows doesn't ask for an administrator.
Unicode true
!include "MUI2.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Scribehaven"
Name "Scribehaven"
; Everything is inside, and nothing is downloaded or run while it installs. An installer that does either looks like malware to virus scanners.
OutFile "out\Scribehaven-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Scribehaven"
InstallDirRegKey HKCU "Software\Scribehaven" "Folder"
SetCompressor /SOLID lzma
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Scribehaven"
VIAddVersionKey "FileDescription" "Scribehaven installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Private"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Install Scribehaven"
!define MUI_WELCOMEPAGE_TEXT "This puts Scribehaven on this computer, with an icon on the desktop and in the Start menu.$\r$\n$\r$\nIf you already have an older version, this one replaces it. It won't affect your stories."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Scribehaven.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Scribehaven"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "This doesn't delete your stories. They'll still be there if you install Scribehaven again."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
; a program that is running can't be opened for writing. The person closes it, because ending it from here is something malware does
!macro CloseApp
  again:
  IfFileExists "$INSTDIR\Scribehaven.exe" 0 closed
  ClearErrors
  FileOpen $0 "$INSTDIR\Scribehaven.exe" a
  IfErrors running
  FileClose $0
  Goto closed
  running:
  MessageBox MB_RETRYCANCEL|MB_ICONINFORMATION "Scribehaven is still open. To close it, right-click its icon next to the clock and choose Close completely. Then press Retry." /SD IDCANCEL IDRETRY again
  SetErrorLevel 3
  Abort
  closed:
!macroend
; only the files this installer brought are taken away, whatever else is in the folder stays
!macro OldFiles
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\icudtl.dat"
  Delete "$INSTDIR\vk_swiftshader_icd.json"
  Delete "$INSTDIR\LICENSE.electron.txt"
  Delete "$INSTDIR\LICENSES.chromium.html"
  Delete "$INSTDIR\version"
  Delete "$INSTDIR\icon.ico"
  Delete "$INSTDIR\electron.exe"
  Delete "$INSTDIR\Scribehaven.exe"
!macroend
Section
  !insertmacro CloseApp
  IfFileExists "$INSTDIR\Scribehaven.exe" 0 +2
    Call ClearOld
  SetOutPath "$INSTDIR"
  File /r "out\win-unpacked\*"
  File "icon.ico"
  WriteUninstaller "$INSTDIR\Uninstall Scribehaven.exe"
  CreateShortCut "$SMPROGRAMS\Scribehaven.lnk" "$INSTDIR\Scribehaven.exe" "" "$INSTDIR\icon.ico"
  CreateShortCut "$DESKTOP\Scribehaven.lnk" "$INSTDIR\Scribehaven.exe" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "Software\Scribehaven" "Folder" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Scribehaven"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall Scribehaven.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd
Function ClearOld
  !insertmacro OldFiles
FunctionEnd
Section "Uninstall"
  !insertmacro CloseApp
  !insertmacro OldFiles
  Delete "$INSTDIR\Uninstall Scribehaven.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Scribehaven.lnk"
  Delete "$DESKTOP\Scribehaven.lnk"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "app.scribehaven.desktop"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.Scribehaven"
  DeleteRegKey HKCU "Software\Scribehaven"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
