@echo off
rem Cartivo: primer arranque desde cmd.exe o con doble clic. Ejecuta
rem tools\setup\setup.ps1 solo en esta sesión (sin cambiar la política de
rem ejecución del sistema) y le pasa los argumentos: -E2E, -Check, -SkipProfile.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\setup\setup.ps1" %*
if errorlevel 1 pause
