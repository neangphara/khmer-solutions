@echo off
setlocal
rem Installs the {{APP}} Word add-in for the current user (no admin rights needed).
set "DEST=%LOCALAPPDATA%\{{APP}}"
if not exist "%DEST%" mkdir "%DEST%"
copy /Y "%~dp0manifest.xml" "%DEST%\manifest.xml" >nul || goto :fail
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "{{GUID}}" /t REG_SZ /d "%DEST%\manifest.xml" /f >nul || goto :fail
echo.
echo Khmer Word Break installed.
echo Close Word completely, open it again, and look for "Khmer Word Break" on the Home tab.
echo.
pause
exit /b 0
:fail
echo Installation failed.
pause
exit /b 1
