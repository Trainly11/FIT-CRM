@echo off
rem Поднимает локальный сервер и открывает дизайн-превью.
rem Превью работает на моковых данных: бэкенд и логин не нужны.

cd /d "%~dp0"
start "" http://localhost:4321/design/preview.html
node design\serve.js
