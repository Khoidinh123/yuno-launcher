param(
    [ValidateSet('build','clippy','test','test-compile','pack-test','account-test','starter-test')][string]$Mode='build',
    [switch]$Release,
    [switch]$Offline
)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(-not(Test-Path 'packages/app-lib/.env')) {
    Copy-Item packages/app-lib/.env.prod packages/app-lib/.env
}
$launcherTools=Join-Path (Split-Path $PSScriptRoot) 'cacon-vn-launcher/tools'
if(Test-Path "$launcherTools/rustup") {
    $env:RUSTUP_HOME="$launcherTools/rustup"
    $env:RUSTUP_TOOLCHAIN='stable-x86_64-pc-windows-gnu'
    $env:CARGO_HOME=Join-Path (Split-Path (Split-Path $PSScriptRoot)) '.cc'
    $compilerRoot="$env:RUSTUP_HOME/toolchains/$env:RUSTUP_TOOLCHAIN"
    $linkerRoot="$compilerRoot/lib/rustlib/x86_64-pc-windows-gnu/bin"
    $resourceTools="$PSScriptRoot/tools/llvm-mingw-20261202-ucrt-x86_64/bin"
    $env:PATH="$resourceTools;$compilerRoot/bin;$linkerRoot;$linkerRoot/self-contained;$launcherTools;$env:PATH"
    $env:CARGO_TARGET_X86_64_PC_WINDOWS_GNU_LINKER="$linkerRoot/self-contained/x86_64-w64-mingw32-gcc.exe"
    $env:CC="$launcherTools/zig-cc.cmd"
    $env:CXX="$launcherTools/zig-cc.cmd"
    $env:AR="$launcherTools/zig-ar.cmd"
    $env:CRATE_CC_NO_DEFAULTS='1'
    $env:ZIG_GLOBAL_CACHE_DIR="$launcherTools/zig-cache"
    $env:ZIG_LOCAL_CACHE_DIR="$PSScriptRoot/target/zig-cache"
}
$env:SQLX_OFFLINE='true'
$env:CARGO_BUILD_JOBS='4'
$env:CARGO_PROFILE_DEV_DEBUG='0'
$env:CARGO_PROFILE_TEST_DEBUG='0'
$env:CARGO_NET_GIT_FETCH_WITH_CLI='true'
$env:GIT_CONFIG_COUNT='2'
$env:GIT_CONFIG_KEY_0='http.sslBackend'
$env:GIT_CONFIG_VALUE_0='openssl'
$env:GIT_CONFIG_KEY_1='core.longpaths'
$env:GIT_CONFIG_VALUE_1='true'
if(Test-Path "$PSScriptRoot/tools/jdk17") {
    $env:JAVA_HOME=(Get-ChildItem "$PSScriptRoot/tools/jdk17" -Directory | Select-Object -First 1).FullName
}
$env:JAVA_OPTS='-Djava.net.preferIPv4Stack=true -Dfile.encoding=UTF-8'
$env:GRADLE_USER_HOME="$PSScriptRoot/tools/gradle-cache"
$cargoArgs=@($Mode,'-p','theseus_gui')
if($Mode -eq 'clippy'){$cargoArgs+=@('-p','theseus','--all-targets')}
if($Mode -eq 'starter-test'){$cargoArgs=@('test','-p','theseus_gui','api::cacon_starter_pack::tests','--bin','theseus_gui')}
if($Mode -eq 'account-test'){$cargoArgs=@('test','-p','theseus_gui','api::cacon_account::tests','--bin','theseus_gui')}
if($Mode -eq 'pack-test'){$cargoArgs=@('test','-p','theseus_gui','api::cacon_pack::tests','--bin','theseus_gui')}
if($Mode -eq 'test'){$cargoArgs=@('test','-p','theseus','--features','tauri','--lib','cacon_offline_tests')}
if($Mode -eq 'test-compile'){$cargoArgs=@('rustc','-p','theseus','--features','tauri','--lib','--tests','--profile','test')}
if($Release){$cargoArgs+='--release'}
if($Offline){$cargoArgs+='--offline'}
if($Mode -eq 'starter-test'){$cargoArgs+=@('--','--include-ignored')}
if($Mode -eq 'test-compile'){
    $manifestResource=Get-ChildItem "$PSScriptRoot/target/debug/build/theseus_gui" -Recurse -Filter libresource.a | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    $cargoArgs+=@('--',"-Clink-arg=$($manifestResource.FullName)")
}
& cargo @cargoArgs
if($LASTEXITCODE -ne 0){throw "Cargo $Mode failed: $LASTEXITCODE"}
