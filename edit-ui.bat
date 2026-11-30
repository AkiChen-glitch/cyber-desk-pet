@echo off
setlocal
set "designer=%~dp0.venv\Scripts\pyside6-designer.exe"
if not exist "%designer%" (
    echo Run start.ps1 once to install the project dependencies.
    pause
    exit /b 1
)
start "" "%designer%" "%~dp0assets\ui\pet_settings.ui" "%~dp0assets\ui\pet_menu.ui"
