@echo off
setlocal
set "GAME=%~dp0dist\index.html"
if not exist "%GAME%" (
  echo Offline game missing. Run npm run build in the APEX GP folder.
  pause
  exit /b 1
)
set "BROWSER="
for %%B in ("%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%LocalAppData%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe") do (
  if not defined BROWSER if exist "%%~B" set "BROWSER=%%~B"
)
if not defined BROWSER (
  start "" "%GAME%"
  exit /b 0
)
rem A dedicated profile lets the game request the discrete GPU even when
rem another browser process is open. No system graphics settings are changed.
start "" "%BROWSER%" --user-data-dir="%LocalAppData%\ApexGP\Player" --no-first-run --no-default-browser-check --force_high_performance_gpu --use-angle=d3d11 --start-maximized --app="file:///%GAME:\=/%"
