@echo off
set "EDGE=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
set "APP=%~dp0index.html"

if exist "%EDGE%" (
    start "" "%EDGE%" --allow-file-access-from-files "%APP%"
) else (
    start "" "%APP%"
)
