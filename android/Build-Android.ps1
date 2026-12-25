# Build a signed, offline APK using the Android SDK and JDK on Windows.
# Requires PowerShell 7.3+, Android SDK Platform 36, Build Tools 36.0.0 and JDK 17+.
[CmdletBinding(DefaultParameterSetName='Signed')]
param(
    [string]$SdkRoot = $env:ANDROID_HOME,
    [string]$JdkRoot = $env:JAVA_HOME,
    [string]$KeyHome = (Join-Path $HOME '.android\kestrel'),
    [Parameter(ParameterSetName='NewKey')][switch]$CreateSigningKey,
    [Parameter(ParameterSetName='Unsigned')][switch]$Unsigned,
    [Parameter(ParameterSetName='SignExisting',Mandatory)][string]$SignExisting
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
if (!$Unsigned -and !$CreateSigningKey -and (!(Test-Path $store) -or !(Test-Path $secret))) {
    throw 'Signing key missing. Restore your original key, or specify -CreateSigningKey only for a new installation.'
}
$null = New-Item -ItemType Directory -Force -Path $work,$dist,$game,"$game\assets","$game\vendor","$work\classes","$work\dex"
if ($SignExisting) {
    $source = (Resolve-Path -LiteralPath $SignExisting).Path
    $info = (& $aapt dump badging $source)[0]
    $code = $settings.manifest.GetAttribute('versionCode','http://schemas.android.com/apk/res/android')
    if (!$info.Contains("name='io.github.nathanpannn.kestrel'") -or !$info.Contains("versionName='$version'") -or !$info.Contains("versionCode='$code'")) {
        throw 'APK package or version mismatch.'
    }
    Copy-Item -LiteralPath $source -Destination "$work\aligned.apk"
} else {
    # The published site is also the complete offline build. Discover new game
    # modules, vehicles and circuits at build time so the APK cannot fall behind.
    $site = Join-Path $project 'docs'
    foreach ($entry in Get-ChildItem -LiteralPath $site -Recurse -File) {
        $file = [IO.Path]::GetRelativePath($site, $entry.FullName).Replace('\','/')
        if ($file -eq '.nojekyll') { continue }
        if ($file -notmatch '^(assets/|vendor/)?[a-zA-Z0-9_.-]+\.(bin|css|html|jpg|js|json|svg|ttf|txt|webmanifest)$') {
            throw "Unsupported game asset path $file. Check MainActivity's local game handler."
        }
        Copy-Item -LiteralPath $entry.FullName -Destination (Join-Path $game $file)
    }
    foreach ($notice in 'license.md','license_faq.md','CREDITS.md') {
        Copy-Item -LiteralPath (Join-Path $project $notice) -Destination "$work\assets"
    }
    & $aapt compile --dir "$PSScriptRoot\res" -o "$work\res.zip"
    & $aapt link -I $android --manifest $manifest -o "$work\base.apk" "$work\res.zip"
    & "$JdkRoot\bin\javac.exe" -encoding UTF-8 -g:none --release 11 -classpath $android -d "$work\classes" "$PSScriptRoot\src\MainActivity.java"
    $classes = (Get-ChildItem "$work\classes" -Filter '*.class' -File -Recurse).FullName
    & $java -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $android --output "$work\dex" @classes
    # A newly linked APK can still be open in a background file scanner.
    for ($attempt=0; ; $attempt++) {
        try {
            $archive = [IO.Compression.ZipFile]::Open("$work\base.apk", [IO.Compression.ZipArchiveMode]::Update)
            break
        } catch [IO.IOException] {
            if ($attempt -ge 20) { throw }
            Start-Sleep -Milliseconds 250
        }
    }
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

}
& $align -c -p 4 "$work\aligned.apk"
if ($Unsigned) {
    $out = Join-Path $dist "Kestrel-v$version-Android-unsigned.apk"
    Copy-Item -LiteralPath "$work\aligned.apk" -Destination $out
    Get-FileHash -Algorithm SHA256 -LiteralPath $out
    return
}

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
$verification = & $java -jar $signer verify --verbose --print-certs "$work\$name"
$verification
# Only a signature compatible with the public v1.3.0 APK is suitable for the handoff.
if ($SignExisting -and !($verification -match 'certificate SHA-256 digest: ebbe82174d733b3dec3b61edabe6cc2fbe8c8d26c20b2106898a997a6d01a5d5$')) {
    throw 'The signing certificate differs from v1.3.0. Do not distribute this APK.'
}
& $align -c -p 4 "$work\$name"
Copy-Item -LiteralPath "$work\$name" -Destination "$dist\$name"
Get-FileHash -Algorithm SHA256 -LiteralPath "$dist\$name"
