$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"

if (-not (Test-Path $csc)) {
  throw "Could not find .NET Framework C# compiler at $csc"
}

$publicDir = Join-Path $root "public"
$dataFile = Join-Path $root "data\wada-sanzo-colors.json"
$outExe = Join-Path $root "WadaSanzoStudio.exe"
$sourceCs = Join-Path $PSScriptRoot "WadaSanzoStudio.cs"

$resourceArgs = New-Object System.Collections.Generic.List[string]

Get-ChildItem -Path $publicDir -Recurse -File | ForEach-Object {
  $rel = $_.FullName.Substring($publicDir.Length).Replace("\", "/")
  $resourceArgs.Add("/resource:$($_.FullName),$rel")
}
if (-not (Test-Path (Join-Path $publicDir "data\wada-sanzo-colors.json"))) {
  $resourceArgs.Add("/resource:$dataFile,/api/colors")
}

$allArgs = @(
  "/nologo",
  "/target:winexe",
  "/optimize+",
  "/out:$outExe",
  "/reference:System.Windows.Forms.dll"
) + $resourceArgs.ToArray() + @($sourceCs)

Write-Host "Embedding $($resourceArgs.Count) assets into $outExe ..."
& $csc @allArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$info = Get-Item $outExe
Write-Host "Built portable standalone exe: $($info.FullName) ($([Math]::Round($info.Length / 1KB, 1)) KB)"
