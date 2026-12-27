param([string]$EnginePath = "$PSScriptRoot/build/SpartanEngine")
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$revision='080ede9a937cc82d948b6eb2e5f0cdefee6116ca'
if (!(Test-Path -LiteralPath "$EnginePath/.git")) {
    if ((Test-Path -LiteralPath $EnginePath) -and (Get-ChildItem -Force -LiteralPath $EnginePath)) {throw 'Choose an empty engine directory.'}
    git init $EnginePath
    git -C $EnginePath remote add origin https://github.com/PanosK92/SpartanEngine.git
    git -C $EnginePath fetch --depth 1 origin $revision
    git -C $EnginePath checkout --detach FETCH_HEAD
}
if ((git -C $EnginePath rev-parse HEAD) -ne $revision) {throw 'Unexpected engine revision.'}
if (!(Test-Path "$EnginePath/.git/kestrel-build") -and (git -C $EnginePath status --porcelain)) {throw 'Use a clean, dedicated checkout for this build.'}
Set-Content -LiteralPath "$EnginePath/.git/kestrel-build" -Value $revision
Get-ChildItem -LiteralPath "$PSScriptRoot/game" -Force | Copy-Item -Destination $EnginePath -Recurse -Force
Push-Location -LiteralPath $EnginePath
try {
    node proving_ground/check_patches.mjs
    node proving_ground/build_world.mjs
    node proving_ground/check_materials.mjs
    node proving_ground/check_vehicles.mjs
    node proving_ground/check_venues.mjs
    node proving_ground/check_track.mjs
    $vswhere = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft Visual Studio/Installer/vswhere.exe'
    $vs = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if(!$vs){throw 'MSVC x64 build tools are required.'}
    $version=& $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationVersion
    $generator=if([int]$version.Split('.')[0] -ge 18){'vs2026'}else{'vs2022'}
    & .\generate_project_files.bat $generator d3d12
    $env:CL='/MP4 /DNDEBUG'
    $env:LINK='/PDBALTPATH:%_PDB%'
    & "$vs/MSBuild/Current/Bin/amd64/MSBuild.exe" spartan.vcxproj /p:Configuration=release /p:Platform=x64 /m:2 /v:minimal
    if($LASTEXITCODE){throw 'MSBuild failed'}
    & "$PSScriptRoot/packaging/Package.ps1" -EnginePath (Get-Location).Path -Destination "$PSScriptRoot/dist"
} finally { Pop-Location }
