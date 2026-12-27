param([Parameter(Mandatory)][string]$EnginePath,[Parameter(Mandatory)][string]$Destination,[switch]$StageOnly)
$ErrorActionPreference='Stop'
$source=Split-Path -Parent $PSScriptRoot
$target=Join-Path $Destination 'Kestrel'
# An incremental overlay can overwrite generated routes. Refuse to stage
# a stale centreline even when the meshes themselves were already baked.
Push-Location -LiteralPath $EnginePath
try {
    & node "$source/game/proving_ground/check_track.mjs"
    if ($LASTEXITCODE) { throw 'Track verification failed. Bake the game world again.' }
} finally { Pop-Location }
if(Test-Path -LiteralPath $target){throw 'Choose a fresh output directory.'}
$null=New-Item -ItemType Directory -Force -Path $target
function Copy-KestrelFile([string]$from,[string]$to){
    $full=Join-Path $target $to
    $null=New-Item -ItemType Directory -Force -Path (Split-Path -Parent $full)
    Copy-Item -LiteralPath $from -Destination $full
}
Copy-KestrelFile "$EnginePath/spartan_d3d12.exe" 'Kestrel.exe'
foreach($item in 'game.xml','START HERE.txt'){Copy-KestrelFile "$PSScriptRoot/$item" $item}
foreach($item in 'CREDITS.md','license.md','license_faq.md'){Copy-KestrelFile "$source/$item" $item}
Copy-Item -LiteralPath "$source/notices" -Recurse -Destination "$target/notices"
foreach($folder in 'data','resources/kestrel') {
    Get-ChildItem -LiteralPath "$EnginePath/$folder" -Recurse -File | Where-Object {
        $_.Name -notlike 'Calibri*' -and $_.Extension -notin '.pdb','.log','.bak','.tmp'
    } | ForEach-Object {
        Copy-KestrelFile $_.FullName ([System.IO.Path]::GetRelativePath($EnginePath,$_.FullName))
    }
}
foreach($item in 'kestrel','kestrel_mesa','kestrel_harbour','kestrel_verde','kestrel_sakura','kestrel_marina','kestrel_quay','kestrel_cape','kestrel_ember'){
    Copy-KestrelFile "$EnginePath/worlds/$item.world" "worlds/$item.world"
}
foreach($item in 'dxcompiler.dll','libxess.dll','nvngx_dlss.dll','amd_fidelityfx_dx12.dll','amd_fidelityfx_loader_dx12.dll','amd_fidelityfx_upscaler_dx12.dll','d3d12/D3D12Core.dll'){
    Copy-KestrelFile "$EnginePath/third_party/$item" "third_party/$item"
}
Copy-KestrelFile "$EnginePath/third_party/libraries/dxil.dll" 'third_party/dxil.dll'
$courses='alpine','mesa','harbour','verde','sakura','marina','quay','cape','ember'
foreach($id in $courses){
    foreach($item in "cards/$id.jpg","routes/$id.txt"){
        if(!(Test-Path -LiteralPath "$target/resources/kestrel/$item" -PathType Leaf)){throw "Missing circuit file $item"}
    }
}
foreach($model in $courses + 'berlinetta','swift','meridian','vela','forged','forged_gt','forged_r','forged_s','touring'){
    if(!(Test-Path "$target/resources/kestrel/meshes/$model.ksm")){throw "Missing mesh $model"}
}
if ((Get-Item "$target/resources/kestrel/meshes/foliage.rgba").Length -ne 5592404){throw 'Incomplete foliage mip chain'}
if ((Get-Item "$target/resources/kestrel/meshes/decals.rgba").Length -ne 4194304){throw 'Incomplete decal atlas'}
Add-Type -AssemblyName System.Drawing
$card=[System.Drawing.Bitmap]::new(1280,720)
$draw=[System.Drawing.Graphics]::FromImage($card)
$draw.Clear([System.Drawing.Color]::FromArgb(9,14,21))
$draw.TextRenderingHint='AntiAliasGridFit'
$draw.DrawString('///', [System.Drawing.Font]::new('Arial',[single]61,[System.Drawing.FontStyle]::Bold),[System.Drawing.Brushes]::OrangeRed,95,209)
$draw.DrawString('K E S T R E L', [System.Drawing.Font]::new('Arial',[single]56,[System.Drawing.FontStyle]::Bold),[System.Drawing.Brushes]::White,183,214)
$draw.DrawString('M O T O R S P O R T     /     1.10.0', [System.Drawing.Font]::new('Arial',[single]17),[System.Drawing.Brushes]::LightGray,195,321)
$draw.DrawString('Spartan Engine     |     NVIDIA® DLSS     ·     NVIDIA® NGX     ·     NVIDIA® Real-Time Denoisers', [System.Drawing.Font]::new('Arial',[single]15),[System.Drawing.Brushes]::LightGray,107,480)
$card.Save("$target/data/textures/loading.bmp",[System.Drawing.Imaging.ImageFormat]::Bmp)
$draw.Dispose()
$card.Dispose()
if(!$StageOnly){
    $zip=Join-Path $Destination 'Kestrel-v1.10.0-Windows-x64.zip'
    # Keep the distribution independent of the build machine's GPU. Only
    # include compiler-keyed DXIL, never PSO/driver caches, settings or logs.
    $payload = @(Get-ChildItem -LiteralPath $target -File -Recurse)
    $cache = Join-Path $target 'cache/shaders/dxc'
    foreach ($mode in @('normal','safe')) {
        $arguments = @('--bake-shaders', '--no-steam')
        if ($mode -eq 'safe') { $arguments += '--safe-mode' }
        $process = Start-Process -FilePath "$target/Kestrel.exe" -WorkingDirectory $target -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
        $log = Join-Path $target 'logs/log.txt'
        if ($process.ExitCode -ne 0 -or !(Test-Path $log) -or
            !(Select-String -Path $log -SimpleMatch 'Shader bake finished' -Quiet) -or
            (Select-String -Path $log -Pattern '^Error:' -Quiet)) {
            throw "Shader bake failed in $mode mode. Check $log."
        }
        $bytecode = @(Get-ChildItem -LiteralPath $cache -Filter '*.bin' -File)
        if (!$bytecode.Count) { throw "The shader bake produced no DXIL." }
        Write-Host "$mode mode complete. $($bytecode.Count) compiled shaders available."
    }
    $archive = [IO.Compression.ZipFile]::Open($zip,[IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($f in ($payload + $bytecode)) {
            $entry = 'Kestrel/' + [IO.Path]::GetRelativePath($target,$f.FullName).Replace('\','/')
            $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$f.FullName,$entry,[IO.Compression.CompressionLevel]::Optimal)
        }
    } finally {
        $archive.Dispose()
    }
    Get-FileHash -Algorithm SHA256 -LiteralPath $zip
}
