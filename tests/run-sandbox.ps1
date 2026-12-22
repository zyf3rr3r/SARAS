#Requires -Version 7.3
param([switch]$FullSuite)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path Variable:PSNativeCommandUseErrorActionPreference)) {
    throw 'This PowerShell session cannot stop on native command failures. Use PowerShell 7.4 or later.'
}
$PSNativeCommandUseErrorActionPreference = $true
$run = 'saras-test-' + [guid]::NewGuid().ToString('N')
$network = $null
$container = $null
$saved = @{}

function Set-SarasTestVariable([string]$Name, [string]$Value) {
    $saved[$Name] = [Environment]::GetEnvironmentVariable($Name)
    [Environment]::SetEnvironmentVariable($Name, $Value)
}

Push-Location (Join-Path $PSScriptRoot '../server-backend')
try {
    if ((Test-Path 'bootstrap/cache/config.php') -or $env:APP_CONFIG_CACHE) {
        throw 'Use a checkout without a cached Laravel configuration.'
    }
    $context = docker context show
    $endpoint = docker context inspect $context --format '{{.Endpoints.docker.Host}}'
    if ($endpoint -notmatch '^(npipe:////\./pipe/|unix:///)' -or $env:DOCKER_HOST) {
        throw 'Select a local Docker context and unset DOCKER_HOST before running the sandbox tests.'
    }
    Set-SarasTestVariable DOCKER_CONTEXT $context
    docker version --format 'Docker {{.Server.Version}} ({{.Server.Os}})'
    docker image inspect mysql:8.4 saras-runner:latest --format '{{.RepoTags}} {{.Id}}'
    Set-SarasTestVariable APP_ENV testing
    Set-SarasTestVariable APP_KEY ('base64:' + [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)))
    Set-SarasTestVariable JWT_SECRET ([Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)))
    Set-SarasTestVariable DB_URL 'null'
    Set-SarasTestVariable DB_CONNECTION sqlite
    Set-SarasTestVariable DB_DATABASE ':memory:'
    Set-SarasTestVariable CACHE_STORE array
    Set-SarasTestVariable SESSION_DRIVER array
    Set-SarasTestVariable MAIL_MAILER array
    Set-SarasTestVariable BROADCAST_CONNECTION log
    Set-SarasTestVariable QUEUE_CONNECTION sync
    Set-SarasTestVariable LOG_CHANNEL null
    Set-SarasTestVariable LARAVEL_STORAGE_PATH (Join-Path (Get-Location) 'storage/framework/testing/sandbox')
    foreach ($dir in @('app/private', 'framework/cache/data', 'framework/sessions', 'framework/views', 'framework/testing', 'logs')) {
        New-Item -ItemType Directory -Force -Path (Join-Path $env:LARAVEL_STORAGE_PATH $dir) | Out-Null
    }
    Set-SarasTestVariable MYSQL_ROOT_PASSWORD ([Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)))

    # Docker Desktop suppresses loopback port publishing on internal networks.
    $network = docker network create --driver bridge --opt com.docker.network.bridge.enable_icc=false $run
    $container = docker run --detach --rm --pull=never --name $run --hostname $run --network $network `
        --publish 127.0.0.1::3306 --tmpfs /var/lib/mysql:rw,size=512m --memory 768m --pids-limit 128 `
        --security-opt no-new-privileges:true --env MYSQL_ROOT_PASSWORD --env 'MYSQL_ROOT_HOST=%' `
        mysql:8.4 --local-infile=0 --secure-file-priv= --max-connections=50 --max-execution-time=10000
    $binding = docker port $container 3306/tcp
    if ($binding -notmatch '^127\.0\.0\.1:(\d+)$') { throw "Unexpected MySQL binding: $binding" }
    Set-SarasTestVariable EVAL_DB_PORT $Matches[1]
    Set-SarasTestVariable EVAL_DB_HOST '127.0.0.1'
    Set-SarasTestVariable EVAL_DB_ROOT_USER root
    Set-SarasTestVariable EVAL_DB_ROOT_PASSWORD $env:MYSQL_ROOT_PASSWORD
    Set-SarasTestVariable SARAS_TEST_MYSQL_CONTAINER $container
    Write-Output "Disposable MySQL $run on $binding"

    $check = @'
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
if (!$app->environment('testing') || config('database.default') !== 'sqlite'
    || config('database.connections.sqlite.database') !== ':memory:' || config('database.connections.sqlite.url')
    || config('database.connections.eval_mysql.host') !== '127.0.0.1'
    || (string)config('database.connections.eval_mysql.port') !== getenv('EVAL_DB_PORT')) {
    throw new RuntimeException('Unexpected database configuration.');
}
$db = Illuminate\Support\Facades\DB::connection('eval_mysql');
for ($attempt = 1; ; $attempt++) {
    try {
        $server = $db->selectOne('SELECT @@hostname AS hostname, VERSION() AS version');
        break;
    } catch (PDOException $e) {
        if ($attempt >= 45) throw new RuntimeException('Disposable MySQL did not become ready.');
        sleep(1);
    }
}
if ($server->hostname !== $argv[1]) throw new RuntimeException('Unexpected evaluation server.');
$schemas = $db->table('information_schema.schemata')->whereNotIn('schema_name', ['mysql','information_schema','sys','performance_schema'])->count();
$users = $db->table('mysql.user')->where('user', 'like', 'saras_u_%')->count();
echo "SQLite :memory:, MySQL $server->version, extra schemas: $schemas, evaluation users: $users\n";
if ($schemas || $users) exit(1);
'@
    php -d variables_order=EGPCS -r $check $run
    try {
        $selection = @()
        if (-not $FullSuite) {
            $selection = @('--filter', 'SandboxEvaluationIntegrationTest|SandboxSecurityHardeningTest')
        }
        php -d variables_order=EGPCS vendor/bin/phpunit --colors=never --do-not-cache-result `
            --fail-on-empty-test-suite --fail-on-skipped --testdox @selection
    } finally {
        php -d variables_order=EGPCS -r $check $run
    }
} finally {
    try {
        if ($container) { docker stop --timeout 10 $container | Out-Null }
        if ($network) { docker network rm $network | Out-Null }
    } finally {
        foreach ($name in $saved.Keys) { [Environment]::SetEnvironmentVariable($name, $saved[$name]) }
        Pop-Location
    }
}
