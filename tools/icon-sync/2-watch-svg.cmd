@echo off
rem Rebuild the icons every time the SVG is saved. Assets only, no install.
cd /d H:\DSH\workbench\fr-wf
python tools\icon-sync\sync-icon.py --target orange --watch
pause
