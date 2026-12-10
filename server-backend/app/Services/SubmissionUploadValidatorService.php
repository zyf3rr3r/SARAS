<?php

namespace App\Services;

use App\Support\AssessmentScope;
use Illuminate\Http\UploadedFile;
use ZipArchive;

class SubmissionUploadValidatorService
{
    public const OFFICIAL_COMPETENCY_EXTENSIONS = [
        ...AssessmentScope::FORMATS,
        'web_development' => ['html', 'htm', 'css', 'js', 'php', 'sql'],
    ];

    // Provisional technical upload limit: 20 MiB (20,971,520 bytes) per file,
    // aligned with Laravel max:20480 (1024-byte KiB) and representing the manuscript's 20 MB wording pending confirmation.
    public const MAX_OFFICIAL_FILE_BYTES = 20_971_520;
    public const MAX_DOCX_BYTES = self::MAX_OFFICIAL_FILE_BYTES;
    public const MAX_XLSX_BYTES = self::MAX_OFFICIAL_FILE_BYTES;
    public const MAX_TEXT_BYTES = self::MAX_OFFICIAL_FILE_BYTES;

    // Provisional OOXML decompressed safety ceilings (50 MiB aggregate, 25 MiB single entry) for controlled testing.
    public const MAX_ARCHIVE_EXPANDED_BYTES = 52_428_800;
    public const MAX_SINGLE_ENTRY_EXPANDED_BYTES = 26_214_400;
    public const MAX_ARCHIVE_ENTRIES = 500;
    public const MAX_SPREADSHEET_CELLS = 50_000;
    // Compression-ratio guard applied to entries expanding past 1 MiB to deter ZIP bombs.
    public const RATIO_CHECK_MIN_UNCOMPRESSED_BYTES = 1_048_576;
    public const MAX_COMPRESSION_RATIO = 100.0;
    public const MAX_WEB_FILES = 30;
    public const MAX_WEB_TOTAL_BYTES = 50_000_000;

    /**
     * Validate uploaded files for a new SARAS assessment submission.
     *
     * @param string $skillArea
     * @param array<int, UploadedFile> $files
     * @param string|null $expectedProgrammingLanguage
     * @return array{valid: bool, message?: string, hashes?: array<int, string>}
     */
    public function validateSubmissionUpload(
        string $skillArea,
        array $files,
        ?string $expectedProgrammingLanguage = null
    ): array {
        $skill = strtolower(trim($skillArea));

        if (!AssessmentScope::allows($skill)) {
            return [
                'valid'   => false,
                'message' => 'This competency is outside the supported assessment scope.',
            ];
        }

        if (count($files) === 0) {
            return [
                'valid'   => false,
                'message' => 'Please upload at least one submission file.',
            ];
        }

        if ($skill !== 'web_development' && count($files) > 1) {
            return [
                'valid'   => false,
                'message' => "Exactly one file is allowed for {$skill} submissions.",
            ];
        }

        if ($skill === 'web_development' && count($files) > self::MAX_WEB_FILES) {
            return ['valid' => false, 'message' => 'Web Development submissions may contain at most 30 files.'];
        }

        $hashes = [];
        $totalBytes = 0;
        $seenNames = [];
        foreach ($files as $file) {
            if (!$file instanceof UploadedFile || !$file->isValid()) {
                return [
                    'valid'   => false,
                    'message' => 'The uploaded file is invalid or could not be read.',
                ];
            }

            $ext = strtolower($file->getClientOriginalExtension());
            $name = strtolower($file->getClientOriginalName());
            if (isset($seenNames[$name])) {
                return ['valid' => false, 'message' => 'Duplicate file names are not allowed in one submission.'];
            }
            $seenNames[$name] = true;
            $allowedExtensions = $skill === 'web_development'
                ? self::OFFICIAL_COMPETENCY_EXTENSIONS[$skill]
                : AssessmentScope::formatsFor($skill, $expectedProgrammingLanguage);

            if (!in_array($ext, $allowedExtensions, true)) {
                return [
                    'valid'   => false,
                    'message' => "Invalid file format .{$ext} for " . strtoupper($skill) . ". Allowed format(s): ." . implode(', .', $allowedExtensions),
                ];
            }

            $realPath = $file->getRealPath();
            if (!$realPath || !is_file($realPath)) {
                return [
                    'valid'   => false,
                    'message' => 'Temporary upload file could not be located on the server.',
                ];
            }

            $diskSize = (int) @filesize($realPath);
            $size = $diskSize > 0 ? $diskSize : (int) $file->getSize();
            if ($size <= 0) {
                return [
                    'valid'   => false,
                    'message' => 'Uploaded submission file cannot be empty (0 bytes).',
                ];
            }
            $totalBytes += $size;
            if ($skill === 'web_development' && $totalBytes > self::MAX_WEB_TOTAL_BYTES) {
                return ['valid' => false, 'message' => 'Web Development project files exceed the 50 MB total limit.'];
            }

            $structureCheck = match ($ext) {
                'docx' => $this->validateDocxContainer($realPath, $size),
                'xlsx' => $this->validateXlsxContainer($realPath, $size),
                'sql', 'py', 'java', 'c', 'html', 'htm', 'css', 'js', 'php' => $this->validateSourceTextFile($realPath, $size, $ext),
                default => ['valid' => false, 'message' => "Unsupported extension .{$ext}."],
            };

            if (!$structureCheck['valid']) {
                return $structureCheck;
            }

            $hashes[] = hash_file('sha256', $realPath) ?: '';
        }

        return [
            'valid'  => true,
            'hashes' => $hashes,
        ];
    }

    /**
     * Validate a .docx OOXML container without executing macros or external entities.
     */
    public function validateDocxContainer(string $filePath, int $fileSize): array
    {
        if ($fileSize > self::MAX_DOCX_BYTES) {
            return [
                'valid'   => false,
                'message' => 'DOCX file exceeds the 20 MiB (20,971,520 bytes) maximum file size limit.',
            ];
        }

        $archiveCheck = $this->inspectOoxmlZip(
            $filePath,
            [
                '[Content_Types].xml' => ['Types', 'http://schemas.openxmlformats.org/package/2006/content-types'],
                'word/document.xml' => ['document', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'],
            ],
            ['word/vbaProject.bin']
        );

        if (!$archiveCheck['valid']) {
            return $archiveCheck;
        }

        return ['valid' => true];
    }

    /**
     * Validate an .xlsx OOXML container without executing macros or formulas.
     */
    public function validateXlsxContainer(string $filePath, int $fileSize): array
    {
        if ($fileSize > self::MAX_XLSX_BYTES) {
            return [
                'valid'   => false,
                'message' => 'XLSX file exceeds the 20 MiB (20,971,520 bytes) maximum file size limit.',
            ];
        }

        $archiveCheck = $this->inspectOoxmlZip(
            $filePath,
            [
                '[Content_Types].xml' => ['Types', 'http://schemas.openxmlformats.org/package/2006/content-types'],
                'xl/workbook.xml' => ['workbook', 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'],
            ],
            ['xl/vbaProject.bin']
        );

        if (!$archiveCheck['valid']) {
            return $archiveCheck;
        }

        return ['valid' => true];
    }

    /**
     * Inspect an OOXML ZIP container for zip bombs, path traversal, macros, and malformed XML
     * using archive header metadata before decompressing any entry into memory.
     */
    protected function inspectOoxmlZip(string $filePath, array $requiredEntries, array $forbiddenEntries): array
    {
        $header = @file_get_contents($filePath, false, null, 0, 4);
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($filePath);
        if ($header !== "PK\x03\x04" || !in_array($mime, [
            'application/zip',
            'application/octet-stream',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ], true)) {
            return [
                'valid'   => false,
                'message' => 'Uploaded Office document is not a valid OpenXML (.docx/.xlsx) archive.',
            ];
        }

        $zip = new ZipArchive();
        if ($zip->open($filePath, ZipArchive::CHECKCONS | ZipArchive::RDONLY) !== true) {
            return [
                'valid'   => false,
                'message' => 'Uploaded Office archive could not be opened.',
            ];
        }

        if ($zip->numFiles > self::MAX_ARCHIVE_ENTRIES) {
            $zip->close();
            return [
                'valid'   => false,
                'message' => 'Uploaded Office archive contains too many internal entries.',
            ];
        }

        $totalExpandedBytes = 0;
        $actualExpandedBytes = 0;
        $spreadsheetCells = 0;
        $entryNames = [];
        $maxRatio = (float) config('saras.max_archive_compression_ratio', self::MAX_COMPRESSION_RATIO);

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $stat = $zip->statIndex($i);
            if (!is_array($stat)) {
                $zip->close();
                return ['valid' => false, 'message' => 'Invalid Office archive metadata.'];
            }
            $entryName = (string) ($stat['name'] ?? '');
            $normalized = str_replace('\\', '/', $entryName);
            $canonical = strtolower(rtrim($normalized, '/'));
            if ($normalized !== $entryName || str_starts_with($normalized, '/') || str_contains($normalized, ':')
                || in_array('..', explode('/', $normalized), true) || in_array('.', explode('/', $normalized), true)
                || isset($entryNames[$canonical])) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => 'Uploaded Office archive contains an unsafe internal file path.',
                ];
            }
            $entryNames[$canonical] = true;
            if (preg_match('~(^|/)(vbaproject[^/]*|vbadata\.xml|activex|embeddings|macrosheets|customui)(/|$)~i', $normalized)
                || $zip->getExternalAttributesIndex($i, $os, $attributes) && (($attributes >> 16) & 0170000) === 0120000) {
                $zip->close();
                return ['valid' => false, 'message' => 'Office archives cannot contain macros, embedded objects or symbolic links.'];
            }

            $entrySize = max(0, (int) ($stat['size'] ?? 0));
            $compSize = max(0, (int) ($stat['comp_size'] ?? 0));

            if ($entrySize > self::MAX_SINGLE_ENTRY_EXPANDED_BYTES) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => 'Uploaded Office archive contains an entry exceeding the 25 MiB decompressed entry limit.',
                ];
            }

            if ($entrySize >= self::RATIO_CHECK_MIN_UNCOMPRESSED_BYTES) {
                $ratio = $compSize > 0 ? ($entrySize / $compSize) : INF;
                if ($ratio > $maxRatio) {
                    $zip->close();
                    return [
                        'valid'   => false,
                        'message' => 'Uploaded Office archive failed compression-ratio safety validation.',
                    ];
                }
            }

            $totalExpandedBytes += $entrySize;
            if ($totalExpandedBytes > self::MAX_ARCHIVE_EXPANDED_BYTES) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => 'Uploaded Office archive expands beyond the 50 MiB decompressed safety limit.',
                ];
            }
            if (str_ends_with($entryName, '/')) {
                continue;
            }
            $stream = $zip->getStream($entryName);
            if (!is_resource($stream)) {
                $zip->close();
                return ['valid' => false, 'message' => 'Unreadable Office archive entry.'];
            }
            $content = @stream_get_contents($stream, min(self::MAX_SINGLE_ENTRY_EXPANDED_BYTES, self::MAX_ARCHIVE_EXPANDED_BYTES - $actualExpandedBytes) + 1);
            fclose($stream);
            if (!is_string($content) || strlen($content) !== $entrySize
                || hash('crc32b', $content) !== sprintf('%08x', $stat['crc'])) {
                $zip->close();
                return ['valid' => false, 'message' => 'Office archive contents differ from their entry metadata.'];
            }
            $actualExpandedBytes += strlen($content);
            if (preg_match('/\.(xml|rels)$/i', $entryName)) {
                $dom = new \DOMDocument();
                $parsed = $content !== '' && @$dom->loadXML($content, LIBXML_NONET | LIBXML_COMPACT);
                if (!$parsed || $dom->doctype !== null
                    || preg_match('/macroEnabled|application\/vnd\.ms-office\.vbaProject/i', str_replace("\0", '', $content))) {
                    $zip->close();
                    return ['valid' => false, 'message' => 'Malformed or unsafe XML in the Office archive.'];
                }
                if (isset($requiredEntries[$entryName]) && $requiredEntries[$entryName] !== [
                    $dom->documentElement?->localName, $dom->documentElement?->namespaceURI,
                ]) {
                    $zip->close();
                    return ['valid' => false, 'message' => 'An Office package part has an invalid document type.'];
                }
                if (str_starts_with($canonical, 'xl/') && $dom->documentElement?->localName === 'worksheet') {
                    $spreadsheetCells += $dom->getElementsByTagNameNS($dom->documentElement->namespaceURI ?? '', 'c')->length;
                    if ($spreadsheetCells > self::MAX_SPREADSHEET_CELLS) {
                        $zip->close();
                        return ['valid' => false, 'message' => 'The spreadsheet exceeds the 50,000-cell extraction limit.'];
                    }
                }
            }
        }

        foreach ($forbiddenEntries as $forbidden) {
            if ($zip->locateName($forbidden, ZipArchive::FL_NOCASE) !== false) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => 'Macro-enabled Office files (vbaProject.bin) are not permitted.',
                ];
            }
        }

        foreach (array_keys($requiredEntries) as $required) {
            $idx = $zip->locateName($required);
            if ($idx === false) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => "Malformed Office archive: required part '{$required}' is missing.",
                ];
            }

        }

        $zip->close();
        return ['valid' => true];
    }

    /**
     * Validate a source text file (.sql, .py, .java, .c) without executing it.
     */
    public function validateSourceTextFile(string $filePath, int $fileSize, string $ext): array
    {
        if ($fileSize > self::MAX_TEXT_BYTES) {
            return [
                'valid'   => false,
                'message' => strtoupper($ext) . ' submission file exceeds the 20 MiB (20,971,520 bytes) maximum file size limit.',
            ];
        }

        $content = @file_get_contents($filePath);
        if ($content === false || ($content === '' && $fileSize <= 0)) {
            return [
                'valid'   => false,
                'message' => 'Uploaded source file could not be read.',
            ];
        }

        $binarySignatures = [
            "PK\x03\x04"       => 'ZIP/Office archive',
            "MZ"               => 'Windows executable',
            "\x7FELF"          => 'ELF binary',
            "%PDF-"            => 'PDF document',
            "\x89PNG\r\n\x1a\n"=> 'PNG image',
            "\xFF\xD8\xFF"     => 'JPEG image',
            "SQLite format 3"  => 'SQLite binary database',
            "\xD0\xCF\x11\xE0" => 'Legacy OLE2 binary document',
            "Rar!"             => 'RAR archive',
            "\x1F\x8B"         => 'GZIP archive',
        ];

        foreach ($binarySignatures as $sig => $label) {
            if (str_starts_with($content, $sig)) {
                return [
                    'valid'   => false,
                    'message' => "Uploaded .{$ext} file contains a binary {$label} header instead of plain source text.",
                ];
            }
        }

        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($filePath) ?: '';
        if ((!str_starts_with($mime, 'text/') && !in_array($mime, [
            'application/octet-stream', 'application/sql', 'application/x-sql', 'application/x-php',
            'application/javascript', 'application/x-httpd-php',
        ], true)) || !mb_check_encoding($content, 'UTF-8') || preg_match('/[\x00-\x08\x0B\x0E-\x1F]/', $content)) {
            return [
                'valid'   => false,
                'message' => "Uploaded .{$ext} file must be UTF-8 encoded plain text.",
            ];
        }

        return ['valid' => true];
    }
}
