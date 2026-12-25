@echo off
setlocal
pushd "%~dp0"
if not exist "spartan_d3d12_development.exe" (
    echo Run proving_ground\build.ps1 to build the simulator first.
    pause
    exit /b 1
)
start "" "spartan_d3d12_development.exe" --world worlds/kestrel.world --proving-ground -game --no-steam
popd
