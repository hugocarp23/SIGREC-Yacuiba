@echo off
echo Deteniendo instancias de SIGREC...
taskkill /f /im python.exe /fi "WINDOWTITLE eq SIGREC Backend*" 2>nul
taskkill /f /im node.exe /fi "WINDOWTITLE eq SIGREC Frontend*" 2>nul
echo Servicios detenidos.
pause
