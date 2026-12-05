# Обрезка водяного знака pollinations (нижняя полоса) у свежесгенерированных портретов.
Add-Type -AssemblyName System.Drawing

$dir = "public\portraits"
$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters(1)
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 88)

Get-ChildItem "$dir\*.jpg" | ForEach-Object {
  $img = [System.Drawing.Image]::FromFile($_.FullName)
  try {
    if ($img.Height -le 960) { return }        # уже обрезано
    $cropH = $img.Height - 90
    $bmp = New-Object System.Drawing.Bitmap($img.Width, $cropH)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($img, (New-Object System.Drawing.Rectangle(0, 0, $img.Width, $cropH)), (New-Object System.Drawing.Rectangle(0, 0, $img.Width, $cropH)), [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    $bmp.Save($_.FullName, $enc, $params)
    $bmp.Dispose()
    Write-Output "cropped $($_.Name) -> $cropH"
  } finally {
    $img.Dispose()
  }
}
