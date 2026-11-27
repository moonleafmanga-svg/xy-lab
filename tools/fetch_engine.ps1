param(
    [string]$Destination = (Join-Path (Split-Path -Parent $PSScriptRoot) 'engine'),
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
$url = 'https://github.com/upr-fvx/universal-pokemon-randomizer-fvx/releases/download/vFVX1.6.3/UPR_FVX-v1_6_3-Windows.zip'
$sha256 = '43bf2badbaa06b35bdab10ef438a1b2db4a78dd66d2683ec3c60e1f18edc60e9'

if ((Test-Path (Join-Path $Destination 'UPR-FVX.jar')) -and -not $Force) {
    Write-Host "Engine already present at $Destination. Use -Force to refresh it."
    exit 0
}

$temp = Join-Path ([IO.Path]::GetTempPath()) ('xylab-engine-' + [guid]::NewGuid().ToString('N'))
$zip = Join-Path $temp 'engine.zip'
$extract = Join-Path $temp 'extract'
New-Item -ItemType Directory -Force $temp | Out-Null

try {
    Write-Host 'Downloading UPR-FVX v1.6.3…'
    Invoke-WebRequest -Uri $url -OutFile $zip

    Write-Host 'Verifying checksum…'
    $actual = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -ne $sha256) {
        throw "Engine checksum mismatch. Expected $sha256, got $actual."
    }

    Write-Host 'Extracting…'
    Expand-Archive -Path $zip -DestinationPath $extract -Force
    New-Item -ItemType Directory -Force $Destination | Out-Null
    Copy-Item (Join-Path $extract '*') $Destination -Recurse -Force

    # The bundled launcher/config belong to the standalone UPR GUI and are not used by XY Lab.
    Remove-Item (Join-Path $Destination 'config.ini'),
                (Join-Path $Destination 'launcher.bat'),
                (Join-Path $Destination 'README.txt') -Force -ErrorAction SilentlyContinue

    [IO.File]::WriteAllText(
        (Join-Path $Destination 'engine-version.txt'),
        "UPR-FVX v1.6.3`n$sha256",
        (New-Object System.Text.UTF8Encoding($false)))
    Write-Host "Engine ready at $Destination"
}
finally {
    Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
}
