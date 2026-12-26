@echo off
title Balrog
set "NODE=%ProgramFiles%\nodejs\node.exe"
if not exist "%NODE%" set "NODE=node"
"%NODE%" "%~dp0tools\mistni-server.cjs"
if errorlevel 1 pause
