@echo off
rem Owners' real names out of a Weekly Scoring workbook before it goes to GitHub (Kasey, 2026-12-23).
rem Drag the .xlsx onto this file (or run: clean-workbook.cmd "C:\path\Weekly Scoring.xlsx").
rem It saves "<name> (clean).xlsx" next to the original, with each owner's real name replaced by the site name
rem ("Mr. Beaters", ...). Upload the (clean) copy to the inbox folder on GitHub; the original keeps the names.
setlocal
if "%~1"=="" (
  echo Drag the Weekly Scoring workbook ^(.xlsx^) onto clean-workbook.cmd.
  pause
  exit /b 2
)
if /i not "%~x1"==".xlsx" (
  echo "%~nx1" isn't an .xlsx file.
  pause
  exit /b 2
)
set "OUT=%~dpn1 (clean).xlsx"
pushd "%~dp0"
python -m ingest.owner_names "%~f1" "%OUT%"
set "RC=%ERRORLEVEL%"
popd
echo.
if not "%RC%"=="0" (
  echo NOT CLEANED: see the message above. Don't upload this workbook.
  pause
  exit /b 1
)
echo Cleaned copy: "%OUT%"
echo Upload that file to the inbox folder on GitHub. The original still has the names: don't upload it.
pause
