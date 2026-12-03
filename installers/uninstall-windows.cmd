@echo off
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "{{GUID}}" /f >nul 2>&1
rmdir /S /Q "%LOCALAPPDATA%\{{APP}}" >nul 2>&1
echo Khmer Word Break removed. Restart Word.
pause
