!macro customInit
  nsExec::ExecToLog 'taskkill /T /F /IM "SN-Downloads-video-KH-free.exe"'
  Pop $0
  Sleep 500
!macroend

!macro customInstall
  FileOpen $0 "$INSTDIR\.show-aba-support" w
  FileWrite $0 "1"
  FileClose $0
  WriteRegStr SHELL_CONTEXT "Software\Microsoft\Windows\CurrentVersion\Uninstall\{A7F4B2D8-15E8-4D92-9C50-4D0D5E8B72A1}" "DisplayName" "SN-Downloads-video-KH-free"
  WriteRegStr SHELL_CONTEXT "Software\Microsoft\Windows\CurrentVersion\Uninstall\{A7F4B2D8-15E8-4D92-9C50-4D0D5E8B72A1}" "DisplayVersion" "${VERSION}"
  WriteRegStr SHELL_CONTEXT "Software\Microsoft\Windows\CurrentVersion\Uninstall\{A7F4B2D8-15E8-4D92-9C50-4D0D5E8B72A1}" "Publisher" "Mr. Samnang"
  WriteRegStr SHELL_CONTEXT "Software\Microsoft\Windows\CurrentVersion\Uninstall\{A7F4B2D8-15E8-4D92-9C50-4D0D5E8B72A1}" "InstallLocation" "$INSTDIR"
!macroend

!macro customFinishPage
  Function StartSupportApp
    Exec '"$INSTDIR\SN-Downloads-video-KH-free.exe" --show-support'
  FunctionEnd
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_TEXT "Support developer (show ABA QR)"
  !define MUI_FINISHPAGE_RUN_FUNCTION "StartSupportApp"
  !insertmacro MUI_PAGE_FINISH
!macroend
