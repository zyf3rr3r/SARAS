<#
.SYNOPSIS
    SARAS Automated Backup Script (Database + Student Submission Files)
.DESCRIPTION
    Creates a timestamped backup archive containing:
    1. MySQL database dump (via docker compose exec mysql mysqldump, or SQLite copy if running local SQLite)
    2. Student uploaded submission files (server-backend/storage/app/submissions)
    3. SHA-256 manifest of all backed-up artifacts
#>

param(
    [string]$OutputDir = "$PSScriptRoot\backups"
)

$ErrorActionPreference = "Stop"
$Timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$BackupFolder = Join-Path $OutputDir "saras-backup-$Timestamp"

New-Item -ItemType Directory -Force -Path $BackupFolder | Out-Null
Write-Host "[SARAS Backup] Initializing backup in $BackupFolder..." -ForegroundColor Cyan

# 1. Database backup
$DbDumpPath = Join-Path $BackupFolder "saras-database.sql"
$SqlitePath = Join-Path $PSScriptRoot "server-backend\database\database.sqlite"

$DockerRunning = $false
try {
    $null = docker compose ps --status running 2>$null
    if ($LASTEXITCODE -eq 0) {
        $RunningServices = docker compose ps --services --status running 2>$null
        if ($RunningServices -match "mysql") {
            $DockerRunning = $true
        }
    }
} catch {
    $DockerRunning = $false
}

if ($DockerRunning) {
    Write-Host "[SARAS Backup] Dumping MySQL container database..." -ForegroundColor Yellow
    $DbPassword = if ($env:DB_PASSWORD) { $env:DB_PASSWORD } else { "saras_secret" }
    docker compose exec -T mysql mysqldump -u saras_user "-p$DbPassword" --single-transaction --routines --triggers saras > $DbDumpPath
    Write-Host "[SARAS Backup] MySQL dump saved to $DbDumpPath" -ForegroundColor Green
} elseif (Test-Path $SqlitePath) {
    Write-Host "[SARAS Backup] Copying local SQLite database..." -ForegroundColor Yellow
    Copy-Item -Path $SqlitePath -Destination (Join-Path $BackupFolder "database.sqlite")
    Write-Host "[SARAS Backup] SQLite database copied." -ForegroundColor Green
} else {
    Write-Warning "[SARAS Backup] Neither running MySQL container nor local SQLite file found."
}

# 2. Student submission files backup
$SubmissionsPath = Join-Path $PSScriptRoot "server-backend\storage\app\submissions"
if (Test-Path $SubmissionsPath) {
    $SubmissionsZip = Join-Path $BackupFolder "submissions-files.zip"
    Write-Host "[SARAS Backup] Archiving student submission files..." -ForegroundColor Yellow
    Compress-Archive -Path "$SubmissionsPath\*" -DestinationPath $SubmissionsZip -Force -ErrorAction SilentlyContinue
    Write-Host "[SARAS Backup] Submissions archived." -ForegroundColor Green
}

# 3. Generate SHA-256 verification manifest
$ManifestPath = Join-Path $BackupFolder "sha256-manifest.txt"
Get-ChildItem -Path $BackupFolder -File | ForEach-Object {
    $Hash = (Get-FileHash -Path $_.FullName -Algorithm SHA256).Hash
    "$Hash  $($_.Name)"
} | Set-Content -Path $ManifestPath

# 4. Compress final bundle
$FinalArchive = Join-Path $OutputDir "saras-backup-$Timestamp.zip"
Compress-Archive -Path "$BackupFolder\*" -DestinationPath $FinalArchive -Force
Remove-Item -Path $BackupFolder -Recurse -Force

Write-Host "[SARAS Backup] Completed: $FinalArchive" -ForegroundColor Green
