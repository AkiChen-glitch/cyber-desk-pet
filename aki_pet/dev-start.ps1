param([switch]$SelfTest)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$runtime = Join-Path $projectRoot 'work\dev-runtime\BUG-Clicker.exe'
if (-not (Test-Path -LiteralPath $runtime)) { throw '开发运行库未就绪，请先完成本地调试环境初始化。' }
$env:AKI_DEV_SOURCE = $PSScriptRoot
$env:AKI_DEV = '1'
if (-not $SelfTest) { $env:AKI_PET_DATA = Join-Path $projectRoot 'work\aki-dev-data' }
if (-not $SelfTest) {
    $hasher = [System.Security.Cryptography.SHA256]::Create()
    $hashBytes = $hasher.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($PSScriptRoot.ToLowerInvariant()))
    $hashText = ([BitConverter]::ToString($hashBytes)).Replace('-', '').ToLowerInvariant().Substring(0, 12)
    $pipe = New-Object System.IO.Pipes.NamedPipeClientStream('.', ('aki-pet-dev-' + $hashText), [System.IO.Pipes.PipeDirection]::Out)
    try {
        $pipe.Connect(250)
        $bytes = [System.Text.Encoding]::UTF8.GetBytes('reload')
        $pipe.Write($bytes, 0, $bytes.Length)
        $pipe.Flush()
        $pipe.Dispose()
        return
    } catch { $pipe.Dispose() }
}
$startArgs = @{ FilePath = $runtime; WorkingDirectory = $projectRoot; WindowStyle = 'Hidden' }
if ($SelfTest) { $startArgs.ArgumentList = '--aki-self-test' }
Start-Process @startArgs | Out-Null
