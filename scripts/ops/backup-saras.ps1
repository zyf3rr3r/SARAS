#Requires -Version 7.2
[CmdletBinding(DefaultParameterSetName = 'Pack')]
param(
    [Parameter(Mandatory, ParameterSetName = 'Pack')][string]$DatabaseDump,
    [Parameter(Mandatory, ParameterSetName = 'Pack')][string]$SubmissionRoot,
    [Parameter(Mandatory, ParameterSetName = 'Pack')][string]$OutputDir,
    [Parameter(Mandatory, ParameterSetName = 'Restore')][string]$RestoreArchive,
    [Parameter(Mandatory, ParameterSetName = 'Restore')][ValidatePattern('^[A-Fa-f0-9]{64}$')][string]$ExpectedSHA256,
    [Parameter(Mandatory, ParameterSetName = 'Restore')][string]$Destination
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Test-SarasEntryName([string]$Name) {
    if ($Name -notmatch '^(database\.(sql|sqlite)|private/submissions/[^\\:]+)$' -or
        ($Name.Split('/') | Where-Object { $_ -in '', '.', '..' -or $_ -match '[ .]$' })) {
        throw 'Unexpected backup entry.'
    }
}

function Get-SarasStreamHash([IO.Stream]$Stream) {
    try { return [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($Stream)) }
    finally { $Stream.Dispose() }
}

function Test-SarasArchive([IO.Compression.ZipArchive]$Zip) {
    $entries = @{}
    foreach ($entry in $Zip.Entries) {
        if ($entries.ContainsKey($entry.FullName)) { throw 'Duplicate archive entry.' }
        if ($entry.FullName -ne 'manifest.json') { Test-SarasEntryName $entry.FullName }
        $entries.Add($entry.FullName, $entry)
    }
    $reader = [IO.StreamReader]::new($entries['manifest.json'].Open())
    try { $manifest = $reader.ReadToEnd() | ConvertFrom-Json -AsHashtable }
    finally { $reader.Dispose() }
    $entries.Remove('manifest.json')
    if ($manifest.version -ne 1 -or $manifest.files.Count -ne $entries.Count -or
        @($entries.Keys | Where-Object { $_ -like 'database.*' }).Count -ne 1 -or $entries.Count -lt 2) {
        throw 'Incomplete backup.'
    }
    foreach ($name in $entries.Keys) {
        $entry = $entries[$name]
        if ($entry.Length -eq 0 -or $manifest.files[$name] -ne (Get-SarasStreamHash $entry.Open())) {
            throw 'Empty file or digest mismatch in backup.'
        }
    }
    return $entries.Count
}

if ($PSCmdlet.ParameterSetName -eq 'Pack') {
    $dump = Get-Item -LiteralPath $DatabaseDump
    $source = Get-Item -LiteralPath $SubmissionRoot
    if ($dump.PSIsContainer -or $dump.Extension -notin '.sql', '.sqlite' -or !$source.PSIsContainer -or
        $dump.LinkType -or $source.LinkType -or $dump.Length -eq 0) {
        throw 'Supply a completed SQL dump or consistent SQLite snapshot and the matching private upload directory.'
    }
    $output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDir)
    $prefix = $source.FullName.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
    if ($output -eq $source.FullName -or $output.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase) -or
        $dump.FullName.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Keep the dump and backup directory separate from the upload tree.'
    }
    $files = [ordered]@{}
    $files.Add("database$($dump.Extension)", $dump.FullName)
    $uploads = Join-Path $source.FullName 'submissions'
    if (!(Test-Path -LiteralPath $uploads -PathType Container)) {
        throw 'No submission files found. Check the private storage path.'
    }
    if ((Get-Item -LiteralPath $uploads).Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw 'Linked paths are not supported.'
    }
    foreach ($file in Get-ChildItem -LiteralPath $uploads -Recurse -Force) {
        if ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked paths are not supported.' }
        if ($file.PSIsContainer -or $file.Name -eq '.gitignore') { continue }
        $name = 'private/' + [IO.Path]::GetRelativePath($source.FullName, $file.FullName).Replace('\', '/')
        Test-SarasEntryName $name
        $files.Add($name, $file.FullName)
    }
    if ($files.Count -lt 2) { throw 'No submission files found. Check the private storage path.' }
    $null = [IO.Directory]::CreateDirectory($output)
    $path = Join-Path $output ("saras-{0:yyyyMMdd-HHmmss}-{1}.zip" -f [DateTime]::UtcNow, [Guid]::NewGuid().ToString('N'))
    $temp = "$path.partial"
    $zip = [IO.Compression.ZipFile]::Open($temp, [IO.Compression.ZipArchiveMode]::Create)
    try {
        $hashes = [ordered]@{}
        foreach ($name in $files.Keys) {
            $hashes[$name] = (Get-FileHash -LiteralPath $files[$name] -Algorithm SHA256).Hash
            $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $files[$name], $name)
        }
        $writer = [IO.StreamWriter]::new($zip.CreateEntry('manifest.json').Open())
        try { $writer.Write((@{version = 1; files = $hashes} | ConvertTo-Json)) }
        finally { $writer.Dispose() }
    } finally { $zip.Dispose() }
    $zip = [IO.Compression.ZipFile]::OpenRead($temp)
    try { $count = Test-SarasArchive $zip }
    finally { $zip.Dispose() }
    [IO.File]::Move($temp, $path)
    [pscustomobject]@{ Archive = $path; SHA256 = (Get-FileHash -LiteralPath $path).Hash; Files = $count } | ConvertTo-Json -Compress
} else {
    $target = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
    if (Test-Path -LiteralPath $target) { throw 'Recovery requires a new destination.' }
    $file = [IO.File]::OpenRead((Get-Item -LiteralPath $RestoreArchive).FullName)
    try {
        $digest = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($file))
        if ($digest -ne $ExpectedSHA256) { throw 'Archive digest does not match the trusted record.' }
        $file.Position = 0
        $zip = [IO.Compression.ZipArchive]::new($file, [IO.Compression.ZipArchiveMode]::Read, $true)
        try {
            $count = Test-SarasArchive $zip
            $null = New-Item -ItemType Directory -Path $target -ErrorAction Stop
            [IO.Compression.ZipFileExtensions]::ExtractToDirectory($zip, $target, $false)
        } finally { $zip.Dispose() }
    } finally { $file.Dispose() }
    [pscustomobject]@{ Directory = $target; Files = $count } | ConvertTo-Json -Compress
}
