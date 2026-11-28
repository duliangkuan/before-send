$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$envPath = Join-Path $root '.env'

Write-Host '=== .env self check ===' -ForegroundColor Cyan
Write-Host ''

if (-not (Test-Path $envPath)) {
    Write-Host '[X] .env NOT FOUND. Run init-env.bat first.' -ForegroundColor Red
    exit 1
}

$lines = Get-Content $envPath -Encoding UTF8
$raw = $lines -join "`n"
$ok = $true

Write-Host '--- keys (values masked) ---' -ForegroundColor Cyan
foreach ($line in $lines) {
    if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
        $key = $Matches[1]
        $val = $Matches[2].Trim()
        $len = $val.Length
        if ($len -ge 10) {
            $mask = $val.Substring(0, 6) + '...' + $val.Substring($len - 4)
        }
        elseif ($len -gt 0) {
            $mask = '****'
        }
        else {
            $mask = '(empty)'
        }
        Write-Host ("{0,-24} len={1,3}  {2}" -f $key, $len, $mask)
    }
}

Write-Host ''
Write-Host '--- checks ---' -ForegroundColor Cyan

$dsLine = ($lines | Where-Object { $_ -match '^\s*DEEPSEEK_API_KEY\s*=' } | Select-Object -First 1)

if (-not $dsLine) {
    Write-Host '[X] DEEPSEEK_API_KEY line is missing' -ForegroundColor Red
    $ok = $false
}
else {
    $dsVal = ($dsLine -split '=', 2)[1].Trim()
    $isKey = $dsVal -match '^sk-[A-Za-z0-9_-]{20,}$'
    if ($isKey) {
        Write-Host '[OK] DEEPSEEK_API_KEY looks good' -ForegroundColor Green
    }
    else {
        Write-Host '[X] DEEPSEEK_API_KEY bad format. Must start with sk- and have 20+ chars, no spaces.' -ForegroundColor Red
        Write-Host '    (if it still reads like a placeholder, you did not replace it)' -ForegroundColor Yellow
        $ok = $false
    }
}

$variants = Get-ChildItem $root -Filter '.env*' -Force | Where-Object { $_.Name -ne '.env' }
if ($variants) {
    foreach ($v in $variants) {
        Write-Host ('[!] found ' + $v.Name + ' -- ignored, only .env counts') -ForegroundColor Yellow
    }
}

$bytes = [System.IO.File]::ReadAllBytes($envPath)
if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
    Write-Host '[!] file starts with UTF-8 BOM -- first line may be misread' -ForegroundColor Yellow
}

Write-Host ''
if ($ok) {
    Write-Host 'RESULT: PASS - restart the dev server now.' -ForegroundColor Green
}
else {
    Write-Host 'RESULT: FAIL - fix the [X] items above and run again.' -ForegroundColor Red
}
