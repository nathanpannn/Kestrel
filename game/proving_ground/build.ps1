param([switch]$Offline)
$ErrorActionPreference='Stop'
Push-Location (Resolve-Path "$PSScriptRoot\..")
try {
    $meshes = 'alpine','mesa','harbour','verde','sakura','marina','quay','cape','ember','berlinetta','meridian','vela','swift','forged','forged_gt','forged_r','forged_s','touring'
    $missing = $meshes | Where-Object { !(Test-Path -LiteralPath "resources/kestrel/meshes/$_.ksm") }
    if ($missing -or !(Test-Path -LiteralPath 'resources/kestrel/reports/materials.json') -or !(Test-Path -LiteralPath 'resources/kestrel/meshes/foliage.rgba')) {
        & node proving_ground/build_world.mjs
        if ($LASTEXITCODE) {throw 'Kestrel mesh bake failed'}
    }
    $vswhere="${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
    $vs=& $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if (!$vs) {throw 'MSVC x64 build tools are required'}
    $generator=if ((& $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationVersion).Split('.')[0] -ge 18) {'vs2026'} else {'vs2022'}
    if ($Offline) { & .\generate_project_files.bat $generator d3d12 --skip-setup }
    else { & .\generate_project_files.bat $generator d3d12 }
    if ($LASTEXITCODE) {throw 'Premake failed'}
    $env:CL='/MP4'
    & "$vs\MSBuild\Current\Bin\amd64\MSBuild.exe" spartan.vcxproj /p:Configuration=development /p:Platform=x64 /m:2 /v:minimal
    if ($LASTEXITCODE) {throw 'MSBuild failed'}
} finally { Pop-Location }
