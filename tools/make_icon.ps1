$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$proj = Split-Path -Parent $PSScriptRoot
$assets = Join-Path $proj 'Assets'
New-Item -ItemType Directory -Force $assets | Out-Null

function New-RoundedRect([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $p.AddArc($x, $y, $r, $r, 180, 90)
    $p.AddArc($x + $w - $r, $y, $r, $r, 270, 90)
    $p.AddArc($x + $w - $r, $y + $h - $r, $r, $r, 0, 90)
    $p.AddArc($x, $y + $h - $r, $r, $r, 90, 90)
    $p.CloseFigure()
    return $p
}

$S = 1024
$base = New-Object System.Drawing.Bitmap $S, $S
$g = [System.Drawing.Graphics]::FromImage($base)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear([System.Drawing.Color]::Transparent)

$tile = New-RoundedRect 20 20 984 984 190
$g.SetClip($tile)

$dark = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.Rectangle]::new(0, 0, $S, $S),
    [System.Drawing.Color]::FromArgb(255, 12, 18, 27),
    [System.Drawing.Color]::FromArgb(255, 7, 11, 17), [single]90)
$g.FillRectangle($dark, 0, 0, $S, $S)

$blue = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.Rectangle]::new(0, 0, [int]($S / 2), $S),
    [System.Drawing.Color]::FromArgb(255, 84, 164, 255),
    [System.Drawing.Color]::FromArgb(255, 24, 86, 208), [single]65)
$red = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.Rectangle]::new([int]($S / 2), 0, [int]($S / 2), $S),
    [System.Drawing.Color]::FromArgb(255, 255, 108, 128),
    [System.Drawing.Color]::FromArgb(255, 168, 35, 62), [single]65)
$g.FillRectangle($blue, 0, 0, [int]($S / 2), $S)
$g.FillRectangle($red, [int]($S / 2), 0, [int]($S / 2), $S)

# Glossy diagonal sheen.
$sheen = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.Rectangle]::new(0, 0, $S, $S),
    [System.Drawing.Color]::FromArgb(40, 255, 255, 255),
    [System.Drawing.Color]::FromArgb(0, 255, 255, 255), [single]0)
$sheen.SetSigmaBellShape(0.18, 0.7)
$g.FillRectangle($sheen, 0, 0, $S, $S)

# Darken the outer edges a little.
$vignette = New-Object System.Drawing.Drawing2D.GraphicsPath
$vignette.AddEllipse(-280, -280, $S + 560, $S + 560)
$vignetteBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush $vignette
$vignetteBrush.CenterColor = [System.Drawing.Color]::FromArgb(0, 0, 0, 0)
$vignetteBrush.SurroundColors = @([System.Drawing.Color]::FromArgb(96, 0, 0, 0))
$g.FillPath($vignetteBrush, $vignette)

# Link orbit behind the monogram.
$orbitPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(150, 255, 255, 255)), 7
$state = $g.Save()
$g.TranslateTransform([float]($S / 2), [float]($S / 2))
$g.RotateTransform(-20)
$g.DrawEllipse($orbitPen, [float](-$S * 0.285), [float](-$S * 0.115), [float]($S * 0.57), [float]($S * 0.23))
$g.Restore($state)

# Monogram.
$font = $null
try {
    $font = [System.Drawing.Font]::new('Segoe UI Black', 372, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
} catch {
    $font = [System.Drawing.Font]::new('Arial Black', 372, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
}
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = [System.Drawing.StringAlignment]::Center
$sf.LineAlignment = [System.Drawing.StringAlignment]::Center
$shadow = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(45, 0, 0, 0))
$white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
$g.DrawString('XY', $font, $shadow, [System.Drawing.RectangleF]::new([single]4, [single]7, [single]$S, [single]($S - 26)), $sf)
$g.DrawString('XY', $font, $white, [System.Drawing.RectangleF]::new([single]0, [single]0, [single]$S, [single]($S - 26)), $sf)

# Four-point spark.
$spark = New-Object System.Drawing.Drawing2D.GraphicsPath
$spark.AddPolygon(@(
    (New-Object System.Drawing.PointF 812, 128),
    (New-Object System.Drawing.PointF 838, 188),
    (New-Object System.Drawing.PointF 898, 214),
    (New-Object System.Drawing.PointF 838, 240),
    (New-Object System.Drawing.PointF 812, 300),
    (New-Object System.Drawing.PointF 786, 240),
    (New-Object System.Drawing.PointF 726, 214),
    (New-Object System.Drawing.PointF 786, 188)
))
$g.FillPath($white, $spark)

# Inner rim.
$g.ResetClip()
$rimPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(70, 255, 255, 255)), 8
$g.DrawPath($rimPen, $tile)

$base.Save((Join-Path $assets 'XYLab-icon-1024.png'), [System.Drawing.Imaging.ImageFormat]::Png)

$sizes = @(256, 128, 64, 48, 32, 24, 16)
$pngs = @()
foreach ($size in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $hg = [System.Drawing.Graphics]::FromImage($bmp)
    $hg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $hg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $hg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $hg.DrawImage($base, 0, 0, $size, $size)
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngs += ,@($size, $ms.ToArray())
    $bmp.Dispose()
    $hg.Dispose()
    $ms.Dispose()
}

$ico = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter $ico
$bw.Write([UInt16]0)
$bw.Write([UInt16]1)
$bw.Write([UInt16]$sizes.Count)
$offset = 6 + (16 * $sizes.Count)
foreach ($entry in $pngs) {
    $size = $entry[0]
    $bytes = $entry[1]
    $bw.Write([Byte]$(if ($size -eq 256) { 0 } else { $size }))
    $bw.Write([Byte]$(if ($size -eq 256) { 0 } else { $size }))
    $bw.Write([Byte]0)
    $bw.Write([Byte]0)
    $bw.Write([UInt16]1)
    $bw.Write([UInt16]32)
    $bw.Write([UInt32]$bytes.Length)
    $bw.Write([UInt32]$offset)
    $offset += $bytes.Length
}
foreach ($entry in $pngs) {
    $bw.Write($entry[1])
}
$bw.Flush()
[IO.File]::WriteAllBytes((Join-Path $assets 'XYLab.ico'), $ico.ToArray())
$bw.Dispose()
$ico.Dispose()
$g.Dispose()
$base.Dispose()

Write-Output "Wrote $assets\XYLab.ico and XYLab-icon-1024.png"
