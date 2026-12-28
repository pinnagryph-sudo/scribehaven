; The Windows installer. For the person who runs it only, so Windows doesn't ask for an administrator.
Unicode true
!include "MUI2.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Scribehaven"
Name "Scribehaven"
; the small one downloads Electron, the part that is the same for every app, from its makers' page on GitHub
!ifdef ONLINE
  OutFile "out\Scribehaven-Setup-small.exe"
  ShowInstDetails show
!else
  OutFile "out\Scribehaven-Setup.exe"
!endif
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
!define MUI_WELCOMEPAGE_TEXT "This puts Scribehaven on this computer, with an icon on the desktop and in the Start menu.$\r$\n$\r$\nIf an older version is installed, it is replaced. Your stories stay."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Scribehaven.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Scribehaven"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "Your stories stay on this computer, so they are back if you install Scribehaven again."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!macro CloseApp
  nsExec::Exec 'taskkill /IM Scribehaven.exe'
  Pop $0
  Sleep 1200
  nsExec::Exec 'taskkill /F /IM Scribehaven.exe'
  Pop $0
  Sleep 400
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
!ifdef ONLINE
  InitPluginsDir
  StrCpy $1 "$SYSDIR"
  IfFileExists "$WINDIR\Sysnative\curl.exe" 0 +2
    StrCpy $1 "$WINDIR\Sysnative"
  DetailPrint "Downloading about 160 MB. This can take a few minutes."
  nsExec::Exec '"$1\curl.exe" -L --fail --silent --retry 3 -o "$PLUGINSDIR\e.zip" "https://github.com/electron/electron/releases/download/v${ELECTRON}/electron-v${ELECTRON}-win32-x64.zip"'
  Pop $0
  StrCmp $0 "0" +3
    MessageBox MB_ICONSTOP "The download didn't work. Check the internet connection and run this again. Nothing was changed."
    Abort
  DetailPrint "Checking the download"
  nsExec::Exec 'cmd.exe /c certutil -hashfile "$PLUGINSDIR\e.zip" SHA256 | findstr /i ${HASH}'
  Pop $0
  StrCmp $0 "0" +3
    MessageBox MB_ICONSTOP "The download arrived damaged. Run this again. Nothing was changed."
    Abort
  DetailPrint "Unpacking"
  CreateDirectory "$PLUGINSDIR\e"
  nsExec::Exec '"$1\tar.exe" -xf "$PLUGINSDIR\e.zip" -C "$PLUGINSDIR\e"'
  Pop $0
  StrCmp $0 "0" +3
    MessageBox MB_ICONSTOP "The files couldn't be unpacked. Check that there is 1 GB of free space, then run this again. Nothing was changed."
    Abort
!endif
  !insertmacro CloseApp
  IfFileExists "$INSTDIR\Scribehaven.exe" 0 +2
    Call ClearOld
  SetOutPath "$INSTDIR"
!ifdef ONLINE
  CopyFiles /SILENT "$PLUGINSDIR\e\*" "$INSTDIR" 330000
  Rename "$INSTDIR\electron.exe" "$INSTDIR\Scribehaven.exe"
  Rename "$INSTDIR\LICENSE" "$INSTDIR\LICENSE.electron.txt"
  Delete "$INSTDIR\resources\default_app.asar"
  File "icon.ico"
  SetOutPath "$INSTDIR\resources"
  File "out\win-unpacked\resources\app.asar"
  SetOutPath "$INSTDIR"
  IfFileExists "$INSTDIR\Scribehaven.exe" +3
    MessageBox MB_ICONSTOP "The files couldn't be copied. Close Scribehaven, then run this again."
    Abort
!define ICO "$INSTDIR\icon.ico"
!else
  File /r "out\win-unpacked\*"
!define ICO "$INSTDIR\Scribehaven.exe"
!endif
  WriteUninstaller "$INSTDIR\Uninstall Scribehaven.exe"
  CreateShortCut "$SMPROGRAMS\Scribehaven.lnk" "$INSTDIR\Scribehaven.exe" "" "${ICO}"
  CreateShortCut "$DESKTOP\Scribehaven.lnk" "$INSTDIR\Scribehaven.exe" "" "${ICO}"
  WriteRegStr HKCU "Software\Scribehaven" "Folder" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Scribehaven"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "${ICO}"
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
