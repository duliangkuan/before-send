$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:3001'

Write-Host '=== 1. health ===' -ForegroundColor Cyan
try {
    $h = Invoke-RestMethod "$base/api/health" -TimeoutSec 10
    $h | ConvertTo-Json -Depth 4
    if (-not $h.hasZhihuSecret) {
        Write-Host '[X] ZHIHU_ACCESS_SECRET not loaded' -ForegroundColor Red
    }
    else {
        Write-Host '[OK] zhihu secret loaded' -ForegroundColor Green
    }
}
catch {
    Write-Host '[X] cannot reach api. Is the dev server running?' -ForegroundColor Red
    Write-Host $_.Exception.Message
    exit 1
}

Write-Host ''
Write-Host '=== 2. zhihu search ===' -ForegroundColor Cyan
$q = [uri]::EscapeDataString('怎么和上司沟通')
try {
    $r = Invoke-RestMethod "$base/api/search?q=$q&count=3" -TimeoutSec 20
    if ($r.note) {
        Write-Host ('[!] ' + $r.note) -ForegroundColor Yellow
    }
    if ($r.hits) {
        Write-Host ('got ' + $r.hits.Count + ' hits') -ForegroundColor Green
        foreach ($hit in $r.hits) {
            Write-Host ('  - votes=' + $hit.votes + '  ' + $hit.title)
        }
    }
}
catch {
    Write-Host '[X] search failed' -ForegroundColor Red
    Write-Host $_.Exception.Message
}

Write-Host ''
Write-Host 'If section 2 prints hits, zhihu_search works.' -ForegroundColor Cyan
