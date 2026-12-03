@echo off
rem Rebuild the icons from the design SVG, then install into Program Files (UAC).
cd /d H:\DSH\workbench\fr-wf
python tools\icon-sync\sync-icon.py --target orange --bump --install
pause
