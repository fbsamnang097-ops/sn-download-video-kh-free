!macro customInit
  nsExec::ExecToLog 'taskkill /T /F /IM "SN-Downloads-video-KH-free.exe"'
  Pop $0
  Sleep 500
!macroend

!macro customInstall
  FileOpen $0 "$INSTDIR\.show-aba-support" w
  FileWrite $0 "1"
  FileClose $0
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
