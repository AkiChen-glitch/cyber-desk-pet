$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$VenvPython = Join-Path $ProjectRoot ".venv\Scripts\python.exe"

if (-not (Test-Path -LiteralPath $VenvPython)) {
    throw "Please run start.ps1 once before building."
}

& $VenvPython -m pip install "pyinstaller>=6.10,<7"
& $VenvPython -m PyInstaller --noconfirm --clean --onefile --windowed --name "Cyber Aki" --add-data "assets;assets" (Join-Path $ProjectRoot "main.py")
Write-Host "Built: $ProjectRoot\dist\Cyber Aki.exe"
