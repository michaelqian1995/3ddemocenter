@echo off
setlocal
title PrintLab - Local team scheduling
where py >nul 2>&1
if errorlevel 1 goto python
py -3 -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 goto python
py -3 -B "%~dp0team_server.py" --lan
goto end
:python
python -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 goto missing
python -B "%~dp0team_server.py" --lan
goto end
:missing
echo Install Python 3.10 or newer on this computer, then open this launcher again.
:end
pause
