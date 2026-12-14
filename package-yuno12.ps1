$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$releaseRoot=Join-Path $PSScriptRoot 'release'
$portable=Join-Path $releaseRoot 'YunoLauncher-0.24.2-Yuno12'
New-Item -ItemType Directory -Path "$portable/resources" -Force | Out-Null
Copy-Item target/debug/theseus_gui.exe "$portable/YunoLauncher.exe"
& tools/llvm-mingw-20261202-ucrt-x86_64/bin/llvm-strip.exe --strip-all "$portable/YunoLauncher.exe"
if($LASTEXITCODE -ne 0){throw 'Strip failed'}
Copy-Item target/debug/WebView2Loader.dll "$portable/WebView2Loader.dll"
Copy-Item apps/app/resources/caconmod.zip "$portable/resources/caconmod.zip"
Copy-Item apps/app/resources/yuno-client-support-1.0.0.jar "$portable/resources/yuno-client-support-1.0.0.jar"
Copy-Item apps/app/LICENSE "$portable/LICENSE.txt"
Copy-Item README-YUNO12.txt "$portable/README.txt"
Copy-Item "$portable/YunoLauncher.exe" target/debug/YunoLauncher.exe
$env:PATH="$PSScriptRoot/tools/node-v24.15.0-win-x64;$PSScriptRoot/tools/pnpm10/node_modules/.bin;$PSScriptRoot/../cacon-vn-launcher/tools/cargo/bin;$env:PATH"
$env:CARGO_HOME='C:/Users/ADMIN/Documents/Codex/.cc'
$env:RUSTUP_HOME='C:/Users/ADMIN/Documents/Codex/2026-12-13/cacon-vn-launcher/tools/rustup'
$env:RUSTUP_TOOLCHAIN='stable-x86_64-pc-windows-gnu'
node tools/pnpm10/node_modules/pnpm/bin/pnpm.cjs --filter @modrinth/app exec tauri bundle --debug --bundles nsis --config tauri-cacon-bundle.conf.json *> installer-yuno12-build.log
if($LASTEXITCODE -ne 0){throw 'Installer packaging failed'}
Copy-Item 'target/debug/bundle/nsis/Yuno Launcher_0.24.2-cacon.12_x64-setup.exe' "$releaseRoot/YunoLauncher-0.24.2-Yuno12-Setup.exe"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zipStream=[IO.FileStream]::new("$releaseRoot/YunoLauncher-0.24.2-Yuno12-Portable.zip",[IO.FileMode]::Create,[IO.FileAccess]::ReadWrite)
$zip=[IO.Compression.ZipArchive]::new($zipStream,[IO.Compression.ZipArchiveMode]::Create)
try { foreach($file in Get-ChildItem -LiteralPath $portable -File -Recurse){
 $relative=$file.FullName.Substring($portable.Length+1).Replace('\','/')
 $level=if($relative.EndsWith('.zip')){[IO.Compression.CompressionLevel]::NoCompression}else{[IO.Compression.CompressionLevel]::Fastest}
 [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,"YunoLauncher-0.24.2-Yuno12/$relative",$level) | Out-Null
} } finally {$zip.Dispose()}
