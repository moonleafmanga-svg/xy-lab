param(
    [string]$Version = '1.0.1',
    [string]$Runtime = 'win-x64'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$engine = Join-Path $root 'engine'
$dist = Join-Path $root 'dist\XYLab'
$zip = Join-Path $root "dist\XYLab-v$Version-$Runtime.zip"

if (-not (Test-Path (Join-Path $engine 'UPR-FVX.jar'))) {
    & (Join-Path $PSScriptRoot 'fetch_engine.ps1') -Destination $engine
}

if (Test-Path $dist) {
    Remove-Item $dist -Recurse -Force
}
if (Test-Path $zip) {
    Remove-Item $zip -Force
}

dotnet publish (Join-Path $root 'PokeXYRandomizer.csproj') `
    -c Release -r $Runtime --self-contained true -p:PublishSingleFile=false -o $dist
if ($LASTEXITCODE -ne 0) {
    throw 'dotnet publish failed.'
}

Write-Host 'Creating release zipâ€¦'
Compress-Archive -Path (Join-Path $dist '*') -DestinationPath $zip -CompressionLevel Optimal
$size = [math]::Round((Get-Item $zip).Length / 1MB, 1)
Write-Host "Release ready: $zip ($size MB)"

