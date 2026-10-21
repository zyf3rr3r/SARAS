$ErrorActionPreference = 'Stop'

$docxPath = (Resolve-Path -LiteralPath '.\SARAS_Sidebar_Navigation_Explanation.docx').Path
$qaDirectory = Join-Path (Get-Location) '.docx_qa'
if (-not (Test-Path -LiteralPath $qaDirectory)) {
    New-Item -ItemType Directory -Path $qaDirectory | Out-Null
}
$pdfPath = Join-Path $qaDirectory 'SARAS_Sidebar_Navigation_Explanation.pdf'

$word = $null
$document = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $document = $word.Documents.Open($docxPath, $false, $true)
    $document.ExportAsFixedFormat($pdfPath, 17)
    Write-Output $pdfPath
}
finally {
    if ($null -ne $document) {
        $document.Close($false)
        [void][Runtime.InteropServices.Marshal]::ReleaseComObject($document)
    }
    if ($null -ne $word) {
        $word.Quit()
        [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}
