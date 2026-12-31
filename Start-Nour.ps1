$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$localNode=Join-Path $PSScriptRoot 'node_modules/node/bin/node.exe'
if (!(Test-Path -LiteralPath $localNode)) {
    npm.cmd ci --legacy-peer-deps
    if ($LASTEXITCODE -ne 0) { throw 'Install failed' }
}
if (!(Test-Path -LiteralPath 'dist/server/server.js')) {
    & $localNode node_modules/vite/bin/vite.js build
    if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
}
if (!(Get-NetTCPConnection -LocalPort 4280 -State Listen -ErrorAction SilentlyContinue)) {
    $service=Start-Process -FilePath $localNode -ArgumentList 'server/demo.mjs' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru
    for($i=0; $i -lt 60; $i++){
        if ($service.HasExited) { throw 'Demo failed to start' }
        if (Get-NetTCPConnection -LocalPort 4280 -State Listen -ErrorAction SilentlyContinue) {break}
        Start-Sleep -Seconds 1
    }
}
Write-Output 'http://127.0.0.1:4280/'
