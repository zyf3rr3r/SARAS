#Requires -Version 7.2
$ErrorActionPreference = 'Stop'
$tool = Join-Path $PSScriptRoot '../scripts/ops/backup-saras.ps1'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../.tmp_verify'))
$name = 'archive-check-' + [Guid]::NewGuid().ToString('N')
$work = Join-Path $root $name
$null = New-Item -ItemType Directory -Path $work
function Assert-SarasRefusal([scriptblock]$Action, [string]$Reason) {
    try { & $Action } catch {
        if ($_.Exception.Message -notlike "*$Reason*") { throw }
        return
    }
    throw "Expected refusal for $Reason"
}

try {
    $tree = Join-Path $work 'empty'
    $dump = Join-Path $work 'test.sql'
    $target = Join-Path $work 'restored'
    $null = New-Item -ItemType Directory -Path $tree
    $params = @{DatabaseDump = $dump; SubmissionRoot = $tree; OutputDir = $work}
    [IO.File]::WriteAllBytes($dump, [byte[]]@())
    Assert-SarasRefusal { & $tool @params } 'completed SQL dump'
    [IO.File]::WriteAllText($dump, 'SELECT 1;')
    Assert-SarasRefusal { & $tool @params } 'No submission files'
    [IO.File]::WriteAllText((Join-Path $tree '.gitignore'), "*")
    Assert-SarasRefusal { & $tool @params } 'No submission files'
    [IO.File]::WriteAllText((Join-Path $tree 'notes.txt'), 'Unrelated file')
    Assert-SarasRefusal { & $tool @params } 'No submission files'
    $null = New-Item -ItemType Directory -Path (Join-Path $tree 'submissions/1')
    [IO.File]::WriteAllText((Join-Path $tree 'submissions/.gitignore'), "*")
    Assert-SarasRefusal { & $tool @params } 'No submission files'
    $file = Join-Path $tree 'submissions/1/data.bin'
    [IO.File]::WriteAllBytes($file, [byte[]]@(0,1,127,128,255))
    $receipt = & $tool @params | ConvertFrom-Json
    if ($receipt.Files -ne 2) { throw 'Only the dump and the submission belong in the archive.' }
    $archive = $receipt.Archive
    Assert-SarasRefusal { & $tool -RestoreArchive $archive -ExpectedSHA256 ('0' * 64) -Destination $target } 'digest does not match'
    $null = & $tool -RestoreArchive $archive -ExpectedSHA256 $receipt.SHA256 -Destination $target
    if ((Get-FileHash -LiteralPath $file).Hash -ne (Get-FileHash -LiteralPath (Join-Path $target 'private/submissions/1/data.bin')).Hash) {
        throw 'Binary file changed during restore.'
    }
    Assert-SarasRefusal { & $tool -RestoreArchive $archive -ExpectedSHA256 $receipt.SHA256 -Destination $target } 'new destination'
    $zip = [IO.Compression.ZipFile]::Open($archive, [IO.Compression.ZipArchiveMode]::Update)
    try {
        $zip.GetEntry('database.sql').Delete()
        $writer = [IO.StreamWriter]::new($zip.CreateEntry('database.sql').Open())
        try { $writer.Write('SELECT 2;') } finally { $writer.Dispose() }
    } finally { $zip.Dispose() }
    $changed = (Get-FileHash -LiteralPath $archive).Hash
    $rejected = Join-Path $work 'rejected'
    Assert-SarasRefusal { & $tool -RestoreArchive $archive -ExpectedSHA256 $changed -Destination $rejected } 'digest mismatch'
    if (Test-Path -LiteralPath $rejected) { throw 'Unexpected partial restore.' }
    Write-Output 'Backup checks passed for incomplete input, binary recovery, wrong digest, existing target and changed archive contents.'
} finally {
    $item = Get-Item -LiteralPath $work
    if ($item.Parent.FullName -eq $root -and $item.Name -eq $name -and !$item.LinkType) {
        Remove-Item -LiteralPath $item.FullName -Recurse -Force
    }
}
