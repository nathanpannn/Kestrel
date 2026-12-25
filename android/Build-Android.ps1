# Build a signed, offline APK using the Android SDK and JDK on Windows.
# Requires PowerShell 7.3+, Android SDK Platform 36, Build Tools 36.0.0 and JDK 17+.
[CmdletBinding()]
param(
    [string]$SdkRoot = $env:ANDROID_HOME,
    [string]$JdkRoot = $env:JAVA_HOME,
    [string]$KeyHome = (Join-Path $HOME '.android\kestrel'),
    [switch]$CreateSigningKey
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
if (!$SdkRoot -or !$JdkRoot) { throw 'Provide -SdkRoot and -JdkRoot or set ANDROID_HOME and JAVA_HOME.' }
$SdkRoot = (Resolve-Path -LiteralPath $SdkRoot).Path
$JdkRoot = (Resolve-Path -LiteralPath $JdkRoot).Path
$tools = Join-Path $SdkRoot 'build-tools\36.0.0'
$android = Join-Path $SdkRoot 'platforms\android-36\android.jar'
$java = Join-Path $JdkRoot 'bin\java.exe'
$aapt = Join-Path $tools 'aapt2.exe'
$align = Join-Path $tools 'zipalign.exe'
$signer = Join-Path $tools 'lib\apksigner.jar'
$project = Split-Path -Parent $PSScriptRoot
$work = Join-Path $project ('build\android\' + [guid]::NewGuid().ToString('N'))
$dist = Join-Path $project 'dist'
$manifest = Join-Path $PSScriptRoot 'AndroidManifest.xml'
[xml]$settings = Get-Content -LiteralPath $manifest -Raw
$version = $settings.manifest.GetAttribute('versionName','http://schemas.android.com/apk/res/android')
$name = "Kestrel-v$version-Android.apk"
$game = Join-Path $work 'assets\game'
$store = Join-Path $KeyHome 'kestrel.p12'
$secret = Join-Path $KeyHome 'signing.dpapi'
if (!$CreateSigningKey -and (!(Test-Path $store) -or !(Test-Path $secret))) {
    throw 'Signing key missing. Restore your original key, or specify -CreateSigningKey only for a new installation.'
}
$null = New-Item -ItemType Directory -Force -Path $work,$dist,$game,"$game\assets","$game\vendor","$work\classes","$work\dex"
# Bundle only game files, including the local Three.js and font notices.
$assets = @(
    'index.html','game.js','budget.js','drive.js','render.js','garage.css','site.webmanifest','icon.svg',
    'vendor/three.module.min.js','vendor/THREE-LICENSE.txt','assets/OFL.txt',
    'assets/Inter-Regular.ttf','assets/Inter-SemiBold.ttf','assets/alpine.json','assets/harbour.json','assets/mesa.json',
    'assets/verde.bin','assets/verde.json','assets/sakura.bin','assets/sakura.json','assets/marina.bin','assets/marina.json',
    'assets/foliage.bin','assets/alpine.bin','assets/mesa.bin','assets/harbour.bin','assets/berlinetta.bin',
    'assets/forged.bin','assets/meridian.bin','assets/touring.bin','assets/vela.bin'
)
foreach ($file in $assets) {
    Copy-Item -LiteralPath (Join-Path $project "docs\$file") -Destination (Join-Path $game $file)
}
foreach ($notice in 'license.md','license_faq.md','CREDITS.md') {
    Copy-Item -LiteralPath (Join-Path $project $notice) -Destination "$work\assets"
}
& $aapt compile --dir "$PSScriptRoot\res" -o "$work\res.zip"
& $aapt link -I $android --manifest $manifest -o "$work\base.apk" "$work\res.zip"
& "$JdkRoot\bin\javac.exe" -encoding UTF-8 -g:none --release 11 -classpath $android -d "$work\classes" "$PSScriptRoot\src\MainActivity.java"
$classes = (Get-ChildItem "$work\classes" -Filter '*.class' -File -Recurse).FullName
& $java -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $android --output "$work\dex" @classes
$archive = [IO.Compression.ZipFile]::Open("$work\base.apk", [IO.Compression.ZipArchiveMode]::Update)
try {
    # Explicit forward slashes are essential for AssetManager. Some Windows
    # aapt2 builds write backslashes into paths below nested asset folders.
    foreach ($entry in Get-ChildItem -LiteralPath "$work\assets" -Recurse -File) {
        $relative = [IO.Path]::GetRelativePath($work,$entry.FullName).Replace('\','/')
        $compression = if ($entry.Extension -eq '.bin') {
            [IO.Compression.CompressionLevel]::NoCompression
        } else { [IO.Compression.CompressionLevel]::Optimal }
        $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$entry.FullName,$relative,$compression)
    }
    $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, "$work\dex\classes.dex", 'classes.dex', [IO.Compression.CompressionLevel]::NoCompression)
} finally { $archive.Dispose() }
& $align -p 4 "$work\base.apk" "$work\aligned.apk"

# Never put signing material in the source or artifact folders. The password
# is protected by Windows DPAPI and passed to Java only through the environment.
if ($CreateSigningKey) {
    if ((Test-Path $store) -or (Test-Path $secret)) { throw 'Refusing to replace an existing signing key.' }
    $null = New-Item -ItemType Directory -Force -Path $KeyHome
    $password = ConvertTo-SecureString ([Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(36))) -AsPlainText -Force
    ConvertFrom-SecureString $password | Set-Content -LiteralPath $secret -Encoding ASCII
} else {
    $password = Get-Content -LiteralPath $secret | ConvertTo-SecureString
}
try {
    $env:KESTREL_KEY_PASS = [Net.NetworkCredential]::new('', $password).Password
    if ($CreateSigningKey) {
        & "$JdkRoot\bin\keytool.exe" -genkeypair -keystore $store -storetype PKCS12 -alias kestrel -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=Kestrel Motorsport' -storepass:env KESTREL_KEY_PASS
    }
    & $java -jar $signer sign --ks $store --ks-key-alias kestrel --ks-pass env:KESTREL_KEY_PASS --v4-signing-enabled false --out "$work\$name" "$work\aligned.apk"
} finally {
    Remove-Item Env:\KESTREL_KEY_PASS -ErrorAction SilentlyContinue
    $password.Dispose()
}
& $java -jar $signer verify --verbose --print-certs "$work\$name"
& $align -c -p 4 "$work\$name"
Copy-Item -LiteralPath "$work\$name" -Destination "$dist\$name"
Get-FileHash -Algorithm SHA256 -LiteralPath "$dist\$name"
