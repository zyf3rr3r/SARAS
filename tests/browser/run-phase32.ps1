$sarasRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$sarasBackend = Join-Path $sarasRoot 'server-backend'
$sarasDatabase = Join-Path $sarasBackend ('storage/framework/phase32-browser-' + [guid]::NewGuid().ToString('N') + '.sqlite')
$sarasProcesses = @()

foreach ($sarasPort in 43280, 43281, 43282, 43283) {
    if (Get-NetTCPConnection -LocalPort $sarasPort -State Listen -ErrorAction SilentlyContinue) {
        throw "Smoke test port $sarasPort already in use"
    }
}

try {
    New-Item -ItemType File -Path $sarasDatabase | Out-Null
    $env:APP_ENV = 'testing'
    $env:APP_DEBUG = 'false'
    $env:DB_CONNECTION = 'sqlite'
    $env:DB_URL = ''
    $env:DB_DATABASE = $sarasDatabase
    $env:CACHE_STORE = 'database'
    $env:DB_CACHE_CONNECTION = 'sqlite'
    $env:DB_CACHE_LOCK_CONNECTION = 'sqlite'
    $env:SESSION_DRIVER = 'array'
    $env:MAIL_MAILER = 'array'
    $env:QUEUE_CONNECTION = 'sync'
    $env:FRONTEND_URL = 'http://127.0.0.1:43280'
    $env:VITE_API_URL = 'http://127.0.0.1:43281/api'
    $env:JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    $env:SARAS_BROWSER_PASSWORD = [guid]::NewGuid().ToString('N')
    $env:SARAS_BROWSER_RESET_TOKEN = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    $env:SARAS_BROWSER_BACKEND = 'http://127.0.0.1:43281'
    $env:SARAS_BROWSER_BACKEND_SECONDARY = 'http://127.0.0.1:43283'
    $env:SARAS_BROWSER_SUBMISSION = & php (Join-Path $sarasBackend 'tests/Browser/seed_phase32.php')
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    foreach ($sarasPort in 43281, 43283) {
        $sarasProcesses += Start-Process -FilePath (Get-Command php).Source -ArgumentList "-S 127.0.0.1:$sarasPort -t public public/index.php" -WorkingDirectory $sarasBackend -RedirectStandardError (Join-Path $sarasBackend "storage/logs/phase32-browser-php-$sarasPort.log") -PassThru -WindowStyle Hidden
    }
    $sarasProcesses += Start-Process -FilePath (Get-Command node).Source -ArgumentList 'node_modules/vite/bin/vite.js --host 127.0.0.1 --port 43280 --strictPort' -WorkingDirectory $sarasRoot -RedirectStandardOutput (Join-Path $sarasBackend 'storage/logs/phase32-browser-vite.log') -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 4
    & node --test (Join-Path $PSScriptRoot 'phase32-smoke.mjs')
    exit $LASTEXITCODE
} finally {
    foreach ($sarasProcess in $sarasProcesses) {
        if (!$sarasProcess.HasExited) { Stop-Process -Id $sarasProcess.Id }
    }
    Remove-Item -LiteralPath $sarasDatabase -ErrorAction SilentlyContinue
}
